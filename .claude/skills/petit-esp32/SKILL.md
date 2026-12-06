---
name: petit-esp32
version: 1.0.0
description: Desenvolver e revisar o PETIT ESP32-S3 preservando hardware, áudio, rede e segurança.
---

# Skill PETIT ESP32

Use somente no projeto PETIT com AI para XH-S3E-AI V1.0 / ESP32-S3-WROOM-N16R8. Leia AGENTS.md e o sketch 1.0.6 completo antes de editar.

O baseline vivo encontrado no Box em 06/12/2026 é PETI_VOICE_LIVE.ino, Box ID 2634584491164, ETag 4. A 1.0.6 já possui áudio I2S em tarefas FreeRTOS, buffer de 1 MB PSRAM, botões, volume por voz, consulta Wi-Fi, LED RGB e OLED. Não substitua por backup 1.0.4.

Arquitetura: gemini-4-live para áudio direto WSS/TLS; Cloudflare Worker somente para token efêmero e pesquisa; gemini-4-neon + Google Search para pesquisa aprofundada. A ponte Python /peti continua como fallback.

Entrada PCM16 LE mono 16 kHz; saída PCM mono 24 kHz. Primeira mensagem WebSocket é setup; tratar toolCall/toolResponse, transcrições, GoAway e sessionResumptionUpdate. Token Live apenas em RAM.

Adicionar Wi-Fi multi-rede 2,4 GHz em NVS, failover, reconexão não bloqueante e SoftAP temporário autenticado. Nunca entregar credenciais Wi-Fi ao modelo.

Allowlist inicial: volume, LED, status Wi-Fi, diagnóstico e pesquisa. Sem GPIO arbitrário, shell ou servo sem validação física. Não usar TLS inseguro, não versionar secrets e não declarar COM5/áudio/WSS testados sem evidência.