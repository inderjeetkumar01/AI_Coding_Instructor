# AI Coding Instructor

Ask programming questions, follow up on an explanation, and review saved answers. The Express app serves the browser UI and API. MongoDB stores accounts and history, and Gemini generates answers. Submitted code goes to Gemini, so leave credentials out of prompts.

![Start a coding question](.github/assets/welcome.png)

![Example chat with a simulated answer](.github/assets/chat.png)

## Run locally

Use Node.js 22.12+ and Docker with Compose. From the repository root, run the following commands on first setup.

```sh
docker compose up -d --wait
cd backend
npm ci
cp -n .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into `JWT_SECRET` in `backend/.env`. Set `GEMINI_API_KEY` using [Google AI Studio](https://aistudio.google.com/apikey). Optionally set `GEMINI_MODEL` to override the default. Run `npm start` from `backend`, open [localhost:8000](http://localhost:8000), and register.

MongoDB listens on `127.0.0.1:27017` without authentication for local development. Run `docker compose down` from the root to stop it. The named volume retains data across restarts.

## Chat and history

- Local previews at `http://127.0.0.1:3000/frontend/register.html` or the localhost equivalent use Express on port 8000. Other pages use the same origin as the API. For separate hosting, set `API_BASE_URL` in `frontend/config.js`.
- Send `{"message":"Explain map"}` to `POST /api/chat`. Include the returned `data.conversationId` on follow-ups to use up to six previous exchanges. New Chat and page reload start fresh. Reopen a thread from History to continue it. History keeps individual exchanges until deleted.
- `GET /api/history` returns up to 20 records. Pass `nextCursor` as `?before=...` to fetch older records. A null cursor marks the end.
- Login and registration share 20 requests per IP per 15 minutes. Chat and analysis share 10 requests per authenticated user per minute. Limits return HTTP 429 and reset on process restart. Multiple replicas need a shared rate-limit store.

See the [backend guide](backend/README.md) for authentication and code analysis examples.

![Login screen](.github/assets/login.png)

## Tests

With Compose running, execute `npm test` from `backend`. Tests use a temporary database on the local MongoDB instance and mock Gemini. They require no API key.

## Configuration and upgrades

Startup checks all three required settings. Use a random JWT secret of at least 32 characters. Changing it invalidates existing sessions. Set `NODE_ENV=production` for same-origin deployment. If hosting the UI separately, set `CORS_ORIGINS` to a comma-separated list of exact frontend origins without trailing slashes. Development defaults allow local previews on port 3000.

Select a saved conversation and choose **Continue chat** to reopen it. History previews the latest answer. Deleting it leaves earlier exchanges intact. Old standalone answers remain viewable. The API supports `?group=conversation` for summaries or `?conversationId=ID` for individual turns, both with the same cursor pagination.

Gemini has a 45-second deadline across retries. The browser stops waiting after 60 seconds. Use **Retry** to send a failed question again.

[Release notes](CHANGELOG.md) · [ISC license](LICENSE)
