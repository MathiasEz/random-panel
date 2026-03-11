# Seguridad

## Controles implementados

- JWT para usuarios web.
- OAuth federado (Google/Twitch/Kick) en backend.
- Refresh tokens rotativos con revocacion.
- Token de binding por streamer para agente.
- Guardas de rol (`STREAMER`, `OPERATOR`, `ADMIN`).
- Validacion de ownership de streamer para permisos y aprobaciones.
- Auditoria de comandos y eventos criticos.

## Controles recomendados en siguiente iteracion

- MFA opcional para cuentas streamer/admin.
- Rotacion automatica de tokens de agente.
- Limites por IP y huella de dispositivo.
- Firma de comandos con nonce anti-replay.
- Alertas de seguridad en Sentry + Grafana.
