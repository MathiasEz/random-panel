# API spec (MVP)

## Auth

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/oauth`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`

## Streamers

- `GET /streamers/my-profile`
- `POST /streamers/my-profile/rotate-agent-token`
- `GET /streamers/:id`
- `POST /streamers/:id/heartbeat`

## Permissions

- `POST /permissions/:streamerId/grant`
- `DELETE /permissions/:streamerId/:operatorUserId`
- `GET /permissions/:streamerId`

## Sessions

- `POST /sessions/request`
- `POST /sessions/:sessionId/approve`
- `POST /sessions/:sessionId/deny`
- `GET /sessions/streamer/:streamerId/pending`

## Observability

- `GET /health`
- `GET /metrics`

## Admin

- `GET /users`
- `POST /users/:id/role`
