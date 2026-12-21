# node-jwt-auth-api

Small Express API with JWT access/refresh auth and a simple notes resource.

## Features

- register / login
- access token + refresh token flow
- protected routes
- role-based admin route
- file-based JSON storage (easy to run locally)

## Run

```bash
npm install
cp .env.example .env
npm run dev
```

## Endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/me`
- `GET /api/notes`
- `POST /api/notes`
- `DELETE /api/notes/:id`
- `GET /api/admin/users` (admin)
