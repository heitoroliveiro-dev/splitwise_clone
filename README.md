# Splitwise Clone

Splitwise Clone is a full-stack expense-sharing app with three clients and a shared API:

- Backend: Express + MongoDB + JWT
- Frontend: React + Vite
- Mobile: Expo / React Native, with web support

The project now runs through Docker Compose so the full stack can be started with one command.

## What Runs In Compose

| Service | Port | Purpose |
| --- | ---: | --- |
| Backend | 3001 | REST API used by web and mobile clients |
| Frontend | 5173 | React web app |
| Mobile web | 8081 | Expo web preview |

The backend connects to the existing MongoDB Atlas cluster configured in [backend/.env](backend/.env), so the app uses the shared project databases instead of a local database container.

## Quick Start

Requirements:

- Docker
- Docker Compose

Start everything from the repository root:

```bash
docker compose up --build
```

Then open:

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- Mobile web: http://localhost:8081
- Backend health: http://localhost:3001/health

## Current Working Status

This repository was validated with the following checks:

- Backend responds on port 3001
- Frontend responds on port 5173
- Expo web responds on port 8081
- Backend connects to the existing Atlas databases

## Docker Architecture

The stack is defined in [docker-compose.yml](docker-compose.yml) and includes:


- A backend container that connects to four logical MongoDB Atlas databases:
	- auth_db
	- user_db
	- expense_db
	- group_db
- A frontend container that points to the backend API
- A mobile container that runs Expo web in container mode

## Environment Variables

Compose supports overrides through your shell environment or a local `.env` file at the repository root.

Useful variables:

- `JWT_SECRET` - JWT signing secret used by the backend
- `VITE_API_URL` - API base URL for the frontend
- `EXPO_PUBLIC_API_URL` - API base URL for the Expo mobile app

Examples:

```bash
VITE_API_URL=http://localhost:3001 docker compose up --build
EXPO_PUBLIC_API_URL=http://192.168.15.14:3001 docker compose up --build
```

If you want to use Expo Go on a physical phone, `EXPO_PUBLIC_API_URL` must point to your computer's LAN IP, not `localhost`.

The backend also performs a one-time startup migration that drops the legacy `username_1` index from the Atlas auth collection. That index was causing new signups to fail with duplicate-key errors.

## Running The Apps Outside Docker

### Backend

```bash
cd backend
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev -- --host --port 5173
```

### Mobile Web

```bash
cd mobile
npm install
npm run web
```

## Project Layout

```text
backend/
frontend/
mobile/
docker-compose.yml
```

### Backend

- `server.js` - Express entry point
- `config/db.js` - MongoDB connections
- `controllers/` - request handlers
- `models/` - Mongoose schemas
- `routes/` - API routes
- `services/` - business logic

### Frontend

- `src/pages/` - page-level screens
- `src/components/` - shared UI components
- `src/context/` - auth state
- `src/services/api.js` - API client

### Mobile

- `App.js` - Expo app entry point
- `app.json` - Expo configuration
- Expo web runs from the same codebase as the mobile app

## API Notes

The backend exposes these core routes:

- `/api/auth/*`
- `/api/users/*`
- `/api/groups/*`
- `/api/expenses/*`

Authentication uses JWTs. After login, the token is stored client-side and sent with protected requests.

## Troubleshooting

### Backend says invalid credentials

That usually means the account does not exist in the current Atlas database, or the password is wrong. The current Docker stack uses the shared Atlas data, not a local MongoDB container.

### Expo Go on phone shows a connection error

Make sure `EXPO_PUBLIC_API_URL` uses your machine's LAN IP, for example:

```bash
EXPO_PUBLIC_API_URL=http://192.168.15.14:3001 docker compose up --build
```

### Web app cannot reach the API

Verify the backend container is running and that the frontend is using the correct API URL.

### Container name conflict

If you previously created a standalone Mongo container, remove it before running Compose:

```bash
docker rm -f splitwise-mongo
```

## Development Goal

The goal of this setup is to keep the project reproducible:

- one command to start the whole stack
- isolated services
- shared Atlas databases for stable development
- consistent API URLs for browser and mobile web

