# Stream Remote Control

Monorepo MVP para controlar acciones de OBS de forma remota con permisos granulares, sesiones aprobadas y trazabilidad completa.

## Stack

- Web: Next.js + TypeScript + Tailwind
- API: NestJS + WebSocket Gateway
- DB: PostgreSQL (Prisma)
- Cache/Eventos: Redis (listo para integrar)
- Agent: Node + obs-websocket-js + socket.io-client

## Arranque local

1. Copia variables: `.env.example` -> `.env`
2. Levanta infraestructura: `docker compose up -d`
3. Instala dependencias: `pnpm install`
4. Genera Prisma client: `pnpm --filter @src/api prisma generate`
5. Ejecuta migraciones: `pnpm --filter @src/api prisma migrate dev`
6. Inicia web + api: `pnpm dev`
7. Inicia agente: `pnpm dev:agent`

## Flujo funcional implementado

1. Streamer y operador se registran/login (JWT)
2. Streamer obtiene su `streamer profile id` y rota su `agent token`
3. Streamer configura permisos por operador
4. Operador solicita sesion
5. Streamer aprueba la sesion
6. Operador envía comandos en tiempo real por WebSocket
7. API valida sesion + permisos + auditoria
8. Agente aplica comando en OBS y responde ACK
9. API persiste resultado y reintenta cuando no hay ACK

## Endpoints principales

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/oauth`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`
- `GET /streamers/my-profile`
- `POST /streamers/my-profile/rotate-agent-token`
- `POST /permissions/:streamerId/grant`
- `DELETE /permissions/:streamerId/:operatorUserId`
- `POST /sessions/request`
- `POST /sessions/:sessionId/approve`
- `POST /sessions/:sessionId/deny`
- `GET /sessions/streamer/:streamerId/pending`
- `GET /users` (admin)
- `POST /users/:id/role` (admin)
- `GET /health`
- `GET /metrics`

## OAuth

- Google: enviar `idToken` a `POST /auth/oauth` con `provider=GOOGLE`
- Twitch: enviar `code` y `redirectUri` a `POST /auth/oauth` con `provider=TWITCH`
- Kick: enviar `code` y `redirectUri` a `POST /auth/oauth` con `provider=KICK`
- Variables requeridas en API: `GOOGLE_CLIENT_ID`, `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `KICK_CLIENT_ID`, `KICK_CLIENT_SECRET`

## Observabilidad y monitoreo

- Sentry backend: configurar `SENTRY_DSN`
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (admin/admin)
- Dashboard preconfigurado: `Stream Remote Overview`
- Alertas preconfiguradas: `No WebSocket Connections` y `High Command Failure Rate`

## Estado actual del MVP

- Auth JWT para usuarios
- Perfil streamer + rotación de token del agente
- Permisos granulares por operador
- Aprobación explícita de sesiones remotas
- WebSocket realtime con delivery confiable (reintentos y timeout)
- Agent binding seguro con token por streamer
- Log de comandos + auditoría + health y metrics

## Próximos pasos recomendados

- Integrar Kick OAuth
- Sustituir UI MVP por paneles separados streamer/operator
- Añadir snapshots periódicos de estado OBS
- Alertas Grafana (errores, timeouts, latencia)
