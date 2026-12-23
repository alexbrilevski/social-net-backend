# Social Net Backend

REST API for the Social Net React app. Built with Node.js, Express, TypeScript and MongoDB.

## Requirements

- Node.js 24 or newer
- Yarn 4
- MongoDB on `localhost:27017` to run the server (tests start their own)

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
| `PUBLIC_URL` | `http://localhost:<PORT>` | Server address used in photo links |
| `UPLOADS_DIR` | `uploads` | Folder for uploaded photos |

## Endpoints

All paths start with `/api/1.0`. Expected failures, such as invalid input, return HTTP 200 with a non-zero `resultCode` and the reasons in `messages`. Requests that need a signed-in user return 401 for guests, and unknown users or paths return 404.

| Method | Path | Body | Description |
|---|---|---|---|
| `GET` | `/health` | | Check the server and database |
| `POST` | `/auth/register` | `email`, `login`, `password` | Create a user, without signing in |
| `POST` | `/auth/login` | `email`, `password`, `rememberMe`, `captcha` | Sign in |
| `DELETE` | `/auth/login` | | Sign out |
| `POST` | `/auth/logout` | | Sign out, same as `DELETE /auth/login` |
| `GET` | `/auth/me` | | Get the signed-in user |
| `GET` | `/security/get-captcha-url` | | Get a captcha image as a data URL: `{ "url": "..." }` |
| `GET` | `/profile/:userId` | | Get a user's profile |
| `PUT` | `/profile` | `fullName`, `aboutMe`, `lookingForAJob`, `lookingForAJobDescription`, `contacts` | Replace your profile (signed-in users) |
| `GET` | `/profile/status/:userId` | | Get a user's status as a JSON string |
| `PUT` | `/profile/status` | `status` | Update your status (signed-in users) |
| `PUT` | `/profile/photo` | multipart form with an `image` file | Replace your photo (signed-in users) |
| `GET` | `/users?page=1&count=10&term=&friend=` | | Get a page of users, newest first, up to 100 per page. `term` searches names; `friend=true` returns only followed users and `friend=false` only the others |
| `GET` | `/follow/:userId` | | Check if you follow a user: `true` or `false` (signed-in users) |
| `POST` | `/follow/:userId` | | Follow a user (signed-in users) |
| `DELETE` | `/follow/:userId` | | Unfollow a user (signed-in users) |
| `GET` | `/profile/:userId/posts?page=1&count=10` | | A user's posts, newest first: `{ items, totalCount, error }` |
| `POST` | `/profile/posts` | `postText` | Add a post to your profile, up to 1000 characters (signed-in users) |
| `DELETE` | `/profile/posts/:postId` | | Delete one of your posts (signed-in users) |
| `PUT` | `/profile/posts/:postId/like` | | Like a post (signed-in users) |
| `DELETE` | `/profile/posts/:postId/like` | | Remove your like (signed-in users) |

### Dialogs

All dialog endpoints are for signed-in users. A message can be up to 1000 characters.

| Method | Path | Body | Description |
|---|---|---|---|
| `GET` | `/dialogs` | | Your conversations, most recently active first, with new message counts |
| `PUT` | `/dialogs/:userId` | | Start a conversation, or move it to the top of your list |
| `GET` | `/dialogs/:userId/messages?page=1&count=10` | | Messages, newest page first; each page is in time order. Marks received messages as viewed |
| `POST` | `/dialogs/:userId/messages` | `body` | Send a message |
| `GET` | `/dialogs/:userId/messages/new?newerThen=<date>` | | Up to 100 messages added after an ISO date. Marks received messages as viewed |
| `GET` | `/dialogs/messages/new/count` | | Number of unread messages sent to you |
| `GET` | `/dialogs/messages/:messageId/viewed` | | Whether the recipient has viewed the message: `true` or `false` |
| `POST` | `/dialogs/messages/:messageId/spam` | | Mark a message sent to you as spam and hide it for you |
| `DELETE` | `/dialogs/messages/:messageId` | | Delete a message for you only |
| `PUT` | `/dialogs/messages/:messageId/restore` | | Restore a message you deleted or marked as spam |

### Common chat

A WebSocket chat for all signed-in users at `ws://localhost:5000/handlers/ChatHandler.ashx`, the same path as in the original API. Connections must come from `CLIENT_ORIGIN` and carry the session cookie.

- On connecting, the client receives the last 100 messages as `[{ "message", "photo", "userId", "userName" }]`, oldest first.
- The client sends plain text. Every client then receives the new message in the same array format.
- Empty messages, messages over 1000 characters and more than 5 messages per second from one user are ignored.
- Signing out closes the user's chat connections.

Photos can be JPEG, PNG, WebP or GIF files up to 10 MB. They are cropped to squares of 100 and 400 pixels and served from `/uploads`.

After 5 failed logins for the same account, `/auth/login` returns `resultCode` 10 and needs a `captcha`. Each captcha works for one attempt and expires after 5 minutes. The limit resets after a successful login or 15 minutes without attempts.

## Scripts

| Command | Description |
|---|---|
| `yarn dev` | Start the server and restart it on changes |
| `yarn start` | Start the server |
| `yarn seed` | Add 60 demo users to the local database, skipping existing ones |
| `yarn test` | Run tests against a temporary MongoDB, without Docker; the first run downloads MongoDB, about 100 MB |
| `yarn typecheck` | Check types |
| `yarn lint` | Run ESLint |
