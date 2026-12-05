"""PETI Live Bridge - PC <-> ESP32-S3 <-> Gemini Live API.

PETI VOICE 1.0.4: escuta continua com VAD automatico, pausa pelo botao SET e diagnostico de conexao.
A chave Gemini permanece somente no computador.
"""
from __future__ import annotations

import asyncio
import hmac
import json
import logging
import os
import socket
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import types
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env", encoding="utf-8-sig")

MODEL = os.getenv("GEMINI_LIVE_MODEL", "gemini-4-live")
HOST = os.getenv("PETI_BRIDGE_HOST", "0.0.0.0")
PORT = int(os.getenv("PETI_BRIDGE_PORT", "8765"))
API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
DEVICE_KEY = os.getenv("PETI_DEVICE_KEY", "").strip()

# Filas limitadas: controlam backpressure e evitam acumular audio antigo sem limite.
DEVICE_OUT_QUEUE_SIZE = 256
MIC_IN_QUEUE_SIZE = 12
# A biblioteca arduinoWebSockets usada no ESP32 define WEBSOCKETS_MAX_DATA_SIZE
# como 15 KiB por mensagem recebida. Enviamos blocos menores para evitar close 1009.
DEVICE_AUDIO_PACKET_BYTES = 8 * 1024
MIC_BATCH_FRAMES = 2  # 2 x 16 ms = 32 ms por envio ao Gemini
MIC_BATCH_WAIT_SECONDS = 0.020


def iter_audio_packets(payload: bytes):
    """Divide PCM recebido em mensagens independentes menores que o limite do ESP32."""
    for offset in range(0, len(payload), DEVICE_AUDIO_PACKET_BYTES):
        yield payload[offset:offset + DEVICE_AUDIO_PACKET_BYTES]


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
log = logging.getLogger("PETI-LIVE")

SYSTEM_PROMPT = """
Você é PETI, um assistente embarcado em um dispositivo ESP32-S3.
Converse sempre em português brasileiro, com frases naturais e objetivas.
O microfone fica em escuta contínua enquanto o usuário não pausar pelo botão SET.
Use a detecção automática de atividade de voz (VAD) para identificar o fim de cada fala.
Responda por áudio sem exigir que o usuário pressione ou solte um botão para cada frase.
Você pode controlar somente o LED RGB integrado, usando a função set_led.
Nunca afirme que executou uma ação antes de receber o resultado da ferramenta.
Não invente sensores, estados ou capacidades do equipamento.
Para mudar o LED, use apenas as cores white, red, green, blue ou off.
Só acione o LED quando o usuário pedir explicitamente.
""".strip()

LED_TOOL = {
    "function_declarations": [
        {
            "name": "set_led",
            "behavior": "BLOCKING",
            "description": "Controla exclusivamente o LED RGB integrado do PETI.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "color": {
                        "type": "STRING",
                        "enum": ["white", "red", "green", "blue", "off"],
                        "description": "Cor do LED. Use off para apagar.",
                    },
                    "on": {
                        "type": "BOOLEAN",
                        "description": "true para acender; false para apagar.",
                    },
                },
                "required": ["color", "on"],
            },
        }
    ]
}


def validate_environment() -> None:
    if not API_KEY or API_KEY.upper().startswith("COLOQUE_"):
        raise RuntimeError("GEMINI_API_KEY não configurada no arquivo server/.env")
    if len(DEVICE_KEY) < 32 or DEVICE_KEY.upper().startswith("COLOQUE_"):
        raise RuntimeError("PETI_DEVICE_KEY precisa ter pelo menos 32 caracteres no server/.env")


def discover_lan_ip() -> str:
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("192.0.2.1", 80))
        return sock.getsockname()[0]
    except OSError:
        return "IP não identificado automaticamente; consulte ipconfig"
    finally:
        sock.close()


async def bridge_device(websocket) -> None:
    remote = getattr(websocket, "remote_address", None)
    log.info("Conexão local recebida de %s", remote)

    try:
        first = await asyncio.wait_for(websocket.recv(), timeout=8)
        if not isinstance(first, str):
            await websocket.close(code=4401, reason="handshake required")
            return
        hello = json.loads(first)
        supplied_key = str(hello.get("key", ""))
        if hello.get("type") != "hello" or not hmac.compare_digest(supplied_key, DEVICE_KEY):
            log.warning("Dispositivo rejeitado: autenticação inválida (%s)", remote)
            await websocket.close(code=4403, reason="forbidden")
            return
    except (asyncio.TimeoutError, json.JSONDecodeError, ConnectionClosed):
        await websocket.close(code=4401, reason="invalid handshake")
        return

    client = genai.Client(api_key=API_KEY, http_options={"api_version": "v1beta"})
    config = {
        "response_modalities": ["AUDIO"],
        "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "input_audio_transcription": {},
        "output_audio_transcription": {},
        "realtime_input_config": {
            "automatic_activity_detection": {"disabled": False}
        },
        "tools": [LED_TOOL],
    }

    pending_tools: dict[str, asyncio.Future] = {}
    loop = asyncio.get_running_loop()
    device_out_queue: asyncio.Queue[tuple[str, str | bytes]] = asyncio.Queue(
        maxsize=DEVICE_OUT_QUEUE_SIZE
    )
    mic_input_queue: asyncio.Queue[bytes | None] = asyncio.Queue(maxsize=MIC_IN_QUEUE_SIZE)
    stats = {
        "mic_queue_drops": 0,
        "mic_frames_forwarded": 0,
        "audio_frames_forwarded": 0,
        "audio_stream_ends": 0,
        "audio_bytes_to_device": 0,
        "audio_max_source_chunk": 0,
        "audio_packets_split": 0,
        "device_queue_peak": 0,
        "device_send_max_ms": 0.0,
        "mic_batches": 0,
        "mic_frames_in_batches": 0,
        "session_started": loop.time(),
    }

    async def queue_json(payload: dict[str, Any]) -> None:
        await device_out_queue.put(("text", json.dumps(payload, ensure_ascii=False)))
        stats["device_queue_peak"] = max(stats["device_queue_peak"], device_out_queue.qsize())

    async def queue_binary(payload: bytes) -> None:
        # Cada mensagem binaria fica abaixo do limite de 15 KiB da biblioteca ESP32.
        # Sao mensagens WebSocket independentes e consecutivas, preservando a ordem PCM.
        if not payload:
            return
        stats["audio_bytes_to_device"] += len(payload)
        stats["audio_max_source_chunk"] = max(stats["audio_max_source_chunk"], len(payload))
        parts = (len(payload) + DEVICE_AUDIO_PACKET_BYTES - 1) // DEVICE_AUDIO_PACKET_BYTES
        if parts > 1:
            stats["audio_packets_split"] += parts - 1
        for packet in iter_audio_packets(payload):
            await device_out_queue.put(("binary", packet))
            stats["device_queue_peak"] = max(stats["device_queue_peak"], device_out_queue.qsize())

    async def write_device() -> None:
        while True:
            kind, payload = await device_out_queue.get()
            started = loop.time()
            try:
                await websocket.send(payload)
                elapsed_ms = (loop.time() - started) * 1000.0
                stats["device_send_max_ms"] = max(stats["device_send_max_ms"], elapsed_ms)
                if kind == "binary":
                    stats["audio_frames_forwarded"] += 1
            finally:
                device_out_queue.task_done()

    try:
        async with client.aio.live.connect(model=MODEL, config=config) as session:
            await queue_json({"type": "status", "state": "connected", "model": MODEL})
            log.info("PETI autenticado; sessão %s estabelecida com %s", remote, MODEL)

            async def read_device() -> None:
                async for message in websocket:
                    if isinstance(message, bytes):
                        if not message:
                            continue
                        # Preserva a fala mais recente e limita a latencia se houver backpressure.
                        if mic_input_queue.full():
                            try:
                                mic_input_queue.get_nowait()
                                mic_input_queue.task_done()
                            except asyncio.QueueEmpty:
                                pass
                            stats["mic_queue_drops"] += 1
                        try:
                            mic_input_queue.put_nowait(message)
                        except asyncio.QueueFull:
                            stats["mic_queue_drops"] += 1
                        continue

                    try:
                        event = json.loads(message)
                    except json.JSONDecodeError:
                        log.warning("Mensagem JSON inválida recebida do ESP32")
                        continue

                    event_type = event.get("type")
                    if event_type == "audio_end":
                        # Pode ser pausa manual pelo SET ou suspensao automatica durante o TTS.
                        # O marcador entra depois de todos os quadros PCM ja recebidos.
                        await mic_input_queue.put(None)
                        log.info("Marcador audio_end recebido do ESP32; encerrando lote de entrada")
                    elif event_type == "tool_result":
                        tool_id = str(event.get("id", ""))
                        future = pending_tools.pop(tool_id, None)
                        if future and not future.done():
                            future.set_result(event)

            async def forward_microphone() -> None:
                while True:
                    frame = await mic_input_queue.get()
                    if frame is None:
                        try:
                            await session.send_realtime_input(audio_stream_end=True)
                            stats["audio_stream_ends"] += 1
                            log.info("Gemini recebeu audio_stream_end (fim/pausa do uplink)")
                        finally:
                            mic_input_queue.task_done()
                        continue

                    # Junta ate 2 quadros de 16 ms (32 ms), faixa recomendada para baixa latencia.
                    # Se chegar audio_end, envia primeiro o lote acumulado e depois o marcador.
                    batch = [frame]
                    end_after_batch = False
                    for _ in range(MIC_BATCH_FRAMES - 1):
                        try:
                            next_frame = await asyncio.wait_for(
                                mic_input_queue.get(), timeout=MIC_BATCH_WAIT_SECONDS
                            )
                        except asyncio.TimeoutError:
                            break
                        if next_frame is None:
                            end_after_batch = True
                            break
                        batch.append(next_frame)

                    try:
                        combined_audio = b"".join(batch)
                        await session.send_realtime_input(
                            audio=types.Blob(data=combined_audio, mime_type="audio/pcm;rate=16000")
                        )
                        stats["mic_frames_forwarded"] += len(batch)
                        stats["mic_batches"] += 1
                        stats["mic_frames_in_batches"] += len(batch)
                    finally:
                        for _ in batch:
                            mic_input_queue.task_done()

                    if end_after_batch:
                        try:
                            await session.send_realtime_input(audio_stream_end=True)
                            stats["audio_stream_ends"] += 1
                            log.info("Gemini recebeu audio_stream_end apos lote de microfone")
                        finally:
                            mic_input_queue.task_done()

            async def execute_tool(function_call) -> types.FunctionResponse:
                name = str(function_call.name or "")
                call_id = str(function_call.id or "")
                args = dict(function_call.args or {})

                if name != "set_led":
                    return types.FunctionResponse(
                        id=call_id, name=name,
                        response={"ok": False, "message": "Ferramenta não autorizada."},
                    )

                color = str(args.get("color", "")).lower()
                on = args.get("on")
                allowed = {"white", "red", "green", "blue", "off"}
                if color not in allowed or not isinstance(on, bool):
                    return types.FunctionResponse(
                        id=call_id, name=name,
                        response={"ok": False, "message": "Parâmetros inválidos."},
                    )

                future = loop.create_future()
                pending_tools[call_id] = future
                await queue_json({
                    "type": "set_led", "id": call_id,
                    "color": color, "on": on,
                })
                try:
                    result = await asyncio.wait_for(future, timeout=5.0)
                    response = {
                        "ok": bool(result.get("ok", False)),
                        "message": str(result.get("message", "Sem confirmação do ESP32.")),
                    }
                except asyncio.TimeoutError:
                    pending_tools.pop(call_id, None)
                    response = {"ok": False, "message": "O ESP32 não confirmou a ação."}

                return types.FunctionResponse(id=call_id, name=name, response=response)

            async def read_gemini() -> None:
                # O SDK google-genai encerra session.receive() ao concluir UM turno.
                # A sessao Live permanece aberta; por isso precisamos reabrir o iterador
                # para receber as proximas respostas sem derrubar as tarefas de rede.
                assistant_audio_active = False
                turn_number = 0

                while True:
                    turn_audio_frames = 0
                    turn_audio_bytes = 0
                    turn_audio_started = None
                    turn_audio_last = None
                    turn_audio_max_gap = 0.0
                    turn_started = loop.time()

                    async for response in session.receive():
                        server_content = response.server_content
                        if server_content:
                            if server_content.input_transcription:
                                await queue_json({
                                    "type": "transcript", "speaker": "user",
                                    "text": server_content.input_transcription.text or "",
                                })
                            if server_content.output_transcription:
                                await queue_json({
                                    "type": "transcript", "speaker": "peti",
                                    "text": server_content.output_transcription.text or "",
                                })

                            model_turn = server_content.model_turn
                            if model_turn:
                                for part in model_turn.parts or []:
                                    inline = part.inline_data
                                    if inline and inline.data:
                                        if not assistant_audio_active:
                                            assistant_audio_active = True
                                            await queue_json({"type": "tts_start"})
                                        audio = inline.data
                                        if isinstance(audio, str):
                                            import base64
                                            audio = base64.b64decode(audio)
                                        audio = bytes(audio)
                                        now = loop.time()
                                        if turn_audio_started is None:
                                            turn_audio_started = now
                                        if turn_audio_last is not None:
                                            turn_audio_max_gap = max(turn_audio_max_gap, now - turn_audio_last)
                                        turn_audio_last = now
                                        await queue_binary(audio)
                                        turn_audio_frames += 1
                                        turn_audio_bytes += len(audio)

                            if server_content.turn_complete:
                                turn_number += 1
                                if assistant_audio_active:
                                    assistant_audio_active = False
                                    await queue_json({"type": "tts_end"})
                                audio_wall = (turn_audio_last - turn_audio_started) if turn_audio_started is not None else 0.0
                                audio_seconds = turn_audio_bytes / 48000.0  # PCM mono 24 kHz / 16-bit
                                first_audio_delay = (turn_audio_started - turn_started) if turn_audio_started is not None else 0.0
                                log.info(
                                    "Turno Gemini %d concluido: audio_frames=%d audio_bytes=%d "
                                    "audio_s=%.2f first_packet_wait_s=%.2f stream_wall_s=%.2f max_gap_s=%.2f "
                                    "fila_saida=%d",
                                    turn_number, turn_audio_frames, turn_audio_bytes, audio_seconds,
                                    first_audio_delay, audio_wall, turn_audio_max_gap, device_out_queue.qsize(),
                                )

                        if response.tool_call:
                            function_responses = []
                            for function_call in response.tool_call.function_calls or []:
                                function_responses.append(await execute_tool(function_call))
                            if function_responses:
                                await session.send_tool_response(function_responses=function_responses)

                    # Em google-genai, receive() termina normalmente em turn_complete.
                    # Nao sair desta tarefa: o proximo receive() atende o proximo turno.
                    log.debug("Iterador receive() do turno encerrado; aguardando proximo turno Gemini")
                    await asyncio.sleep(0)

            writer_task = asyncio.create_task(write_device(), name="peti-device-writer")
            device_task = asyncio.create_task(read_device(), name="peti-device-reader")
            mic_task = asyncio.create_task(forward_microphone(), name="peti-mic-forwarder")
            gemini_task = asyncio.create_task(read_gemini(), name="gemini-live-reader")
            tasks = {writer_task, device_task, mic_task, gemini_task}
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for task in done:
                if task.cancelled():
                    log.warning("Tarefa %s foi cancelada inesperadamente", task.get_name())
                    continue
                exception = task.exception()
                if exception:
                    log.error("Tarefa %s terminou com erro: %r", task.get_name(), exception)
                    raise exception
                log.warning("Tarefa %s terminou sem erro; encerrando as demais tarefas da sessao", task.get_name())
            for task in pending:
                task.cancel()
            await asyncio.gather(*pending, return_exceptions=True)

    except ConnectionClosed as exc:
        received = getattr(exc, "rcvd", None)
        sent = getattr(exc, "sent", None)
        close_code = getattr(received, "code", None) if received else None
        close_reason = getattr(received, "reason", "") if received else "sem close frame recebido"
        sent_code = getattr(sent, "code", None) if sent else None
        lifetime = loop.time() - stats["session_started"]
        log.warning(
            "PETI desconectado (%s): duracao=%.1fs close_code=%s close_reason=%r sent_code=%s "
            "mic_frames=%d mic_batches=%d audio_packets=%d audio_bytes=%d max_source_chunk=%d "
            "split_packets=%d queue_peak=%d queue_pending=%d send_max_ms=%.1f audio_end=%d",
            remote, lifetime, close_code, close_reason, sent_code,
            stats["mic_frames_forwarded"], stats["mic_batches"],
            stats["audio_frames_forwarded"], stats["audio_bytes_to_device"],
            stats["audio_max_source_chunk"], stats["audio_packets_split"],
            stats["device_queue_peak"], device_out_queue.qsize(),
            stats["device_send_max_ms"], stats["audio_stream_ends"],
        )
    except Exception as exc:  # log sem expor chave ou áudio
        log.exception("Falha na sessão PETI: %s", exc)
        try:
            await websocket.send(json.dumps({
                "type": "status", "state": "error", "message": str(exc)[:180]
            }, ensure_ascii=False))
        except Exception:
            pass
    finally:
        for future in pending_tools.values():
            if not future.done():
                future.cancel()
        lifetime = loop.time() - stats["session_started"]
        log.info(
            "Sessao finalizada: duracao=%.1fs mic_frames=%d mic_batches=%d mic_queue_drops=%d "
            "audio_packets=%d audio_bytes=%d max_source_chunk=%d split_packets=%d "
            "queue_peak=%d send_max_ms=%.1f audio_end=%d fila_mic=%d fila_saida=%d",
            lifetime, stats["mic_frames_forwarded"], stats["mic_batches"], stats["mic_queue_drops"],
            stats["audio_frames_forwarded"], stats["audio_bytes_to_device"],
            stats["audio_max_source_chunk"], stats["audio_packets_split"],
            stats["device_queue_peak"], stats["device_send_max_ms"],
            stats["audio_stream_ends"], mic_input_queue.qsize(), device_out_queue.qsize(),
        )


async def main() -> None:
    validate_environment()
    lan_ip = discover_lan_ip()
    log.info("PETI Live Bridge | modelo=%s", MODEL)
    log.info("Servidor WebSocket: ws://%s:%d/peti", lan_ip, PORT)
    log.info("A chave Gemini permanece neste computador; não é enviada ao ESP32.")
    log.info("Mantenha o servidor acessível somente na rede privada confiável.")
    # Keepalive amplo: o ESP32 pode demorar mais para processar o loop durante audio I2S.
    async with serve(
        bridge_device, HOST, PORT, max_size=2**20,
        ping_interval=30, ping_timeout=45, close_timeout=10,
        max_queue=32,
    ):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nPETI Live Bridge encerrado.")