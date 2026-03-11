# Arquitectura tecnica

Sistema distribuido con tres capas principales:

1. `apps/web` (operador/streamer): panel de control, aprobaciones, permisos y monitoreo.
2. `apps/api` (orquestador): autenticacion, autorizacion, sesiones, auditoria y enrutamiento realtime.
3. `apps/agent` (edge local): puente seguro hacia OBS en la PC del streamer.

## Modelo de comunicacion

- API REST para operaciones administrativas.
- WebSocket namespace `/realtime` para control en vivo.
- ACK de agente + reintento automatico en ausencia de confirmacion.

## Principios de seguridad

- OBS nunca se expone a internet.
- Permisos granulares por operador.
- Sesion activa aprobada explicitamente.
- Corte de emergencia.
- Auditoria de eventos y comandos.
