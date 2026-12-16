# Social Net Backend

REST API for the Social Net React app. Built with Node.js, Express, TypeScript and MongoDB.

## Requirements

- Node.js 24 or newer
- Yarn 4
- MongoDB on `localhost:27017`

## Getting started

```bash
yarn install
cp .env.example .env
```

Set `SESSION_SECRET` in `.env` to the output of `openssl rand -hex 32`, then start the server:

```bash
yarn dev
```

The API is served at `http://localhost:5000/api/1.0/`. To check that it works, open `/api/1.0/health`.

## Environment variables

| Name | Default | Description |
|---|---|---|
| `PORT` | `5000` | Server port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/social-net` | Database connection string |
| `SESSION_SECRET` | none, required | Signs session cookies, at least 32 characters |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Front-end origin allowed by CORS |

## Endpoints

All paths start with `/api/1.0`. Except for `/health`, expected failures return HTTP 200 with a non-zero `resultCode` and the reasons in `messages`.

| Method | Path | Body | Description |
|---|---|---|---|
| `GET` | `/health` | | Check the server and database |
| `POST` | `/auth/register` | `email`, `login`, `password` | Create a user, without signing in |
| `POST` | `/auth/login` | `email`, `password`, `rememberMe` | Sign in |
| `DELETE` | `/auth/login` | | Sign out |
| `GET` | `/auth/me` | | Get the signed-in user |

## Scripts

| Command | Description |
|---|---|
| `yarn dev` | Start the server and restart it on changes |
| `yarn start` | Start the server |
| `yarn test` | Run tests against the `social-net-test` database, which is cleared after each test |
| `yarn typecheck` | Check types |
| `yarn lint` | Run ESLint |
