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
yarn dev
```

The API is served at `http://localhost:5000/api/1.0/`. To check that it works, open `/api/1.0/health`.

## Environment variables

| Name | Default | Description |
|---|---|---|
| `PORT` | `5000` | Server port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/social-net` | Database connection string |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Front-end origin allowed by CORS |

## Scripts

| Command | Description |
|---|---|
| `yarn dev` | Start the server and restart it on changes |
| `yarn start` | Start the server |
| `yarn test` | Run tests against the `social-net-test` database, which is cleared after each test |
| `yarn typecheck` | Check types |
| `yarn lint` | Run ESLint |
