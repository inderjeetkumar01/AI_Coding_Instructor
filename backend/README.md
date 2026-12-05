# AI CODING INSTRUCTER — Backend

A simple, beginner-friendly backend where a registered user can send code and ask
Gemini to **explain**, **debug**, or **improve** it. AI results are saved per user
in MongoDB.

## Technologies

- Node.js (ES Modules)
- Express.js
- MongoDB + Mongoose
- Official Gemini SDK (`@google/genai`)
- JWT (`jsonwebtoken`)
- Password hashing (`bcryptjs`)
- `dotenv`, `cors`

## Features

- Register / Login with hashed passwords + JWT (expires in 7 days)
- `POST /api/ai` — explain / debug / improve code (javascript, java, python)
- `GET /api/history` — view only your own history (newest first)
- `DELETE /api/history/:id` — delete only your own history
- Centralized error handling, no code execution, ownership via verified JWT

## Setup

1. This project already exists — do not run `npm init` again. If dependencies
   are missing, install them:

```bash
cd backend
npm install
```

2. Copy the example env file and fill in your real values:

```bash
copy .env.example .env
```

3. Required environment variables (`backend/.env`):

```env
PORT=8000
MONGODB_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
JWT_SECRET=your_jwt_secret
```

Get `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey).

## Run

```bash
cd backend
npm run dev    # or: npm start
```

Startup flow: load `.env` → connect MongoDB → start Express.
If MongoDB connection fails, the server logs the error and exits.

Health check (no auth):

```http
GET /api/health
```

## Authentication flow

1. `POST /api/auth/register` with name/email/password → user created (409 if
   email exists).
2. `POST /api/auth/login` with email/password → JWT returned.
3. Send the JWT on protected routes:

```http
Authorization: Bearer <JWT>
```

The middleware verifies the token and sets `req.userId`. Ownership
(`userId`) always comes from the verified JWT — never from the client.

## API endpoints

| Method | Endpoint               | Auth | Description                          |
| ------ | ---------------------- | ---- | ------------------------------------ |
| GET    | `/api/health`          | No   | Health check                         |
| POST   | `/api/auth/register`   | No   | Register a new user                  |
| POST   | `/api/auth/login`      | No   | Login, receive JWT                   |
| POST   | `/api/ai`              | Yes  | Explain / debug / improve code       |
| GET    | `/api/history`         | Yes  | Get logged-in user's history         |
| DELETE | `/api/history/:id`     | Yes  | Delete one history item (owner only) |

### Register

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "John",
  "email": "john@example.com",
  "password": "password123"
}
```

### Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

### Explain

```http
POST /api/ai
Authorization: Bearer <JWT>
Content-Type: application/json

{
  "language": "javascript",
  "code": "const x = 10;\nconsole.log(x);",
  "operation": "explain"
}
```

### Debug

```json
{
  "language": "javascript",
  "code": "const x = 10;\nconsole.log(y);",
  "operation": "debug"
}
```

### Improve

```json
{
  "language": "javascript",
  "code": "function add(a,b){return a+b;}",
  "operation": "improve"
}
```

### History / Delete

```http
GET /api/history
Authorization: Bearer <JWT>
```

```http
DELETE /api/history/:id
Authorization: Bearer <JWT>
```

## Gemini SDK setup

- Official package: `@google/genai` (the old `@google/generative-ai`
  package is deprecated).
- Verified pattern (see `src/config/gemini.js` and `src/services/gemini.service.js`):

```js
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const response = await ai.models.generateContent({
  model: "gemini-3.5-flash",
  contents: "Why is the sky blue?",
});

console.log(response.text);
```

- The model defaults to `gemini-3.5-flash`; override with `GEMINI_MODEL` in `.env`.
- All Gemini logic lives in `src/services/gemini.service.js`; controllers never
  call the SDK directly.

## Security notes

- `.env` is git-ignored — never commit secrets.
- Passwords are hashed with bcrypt; hashes are never returned in responses.
- JWT contains only `userId` and expires in 7 days.
- Submitted code is never executed — only sent to Gemini for analysis.
- History queries always filter by `req.userId` from the verified JWT.

## Folder structure

```text
backend/
├── src/
│   ├── config/
│   │   ├── db.js
│   │   └── gemini.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── ai.controller.js
│   │   └── history.controller.js
│   ├── middleware/
│   │   ├── auth.middleware.js
│   │   └── error.middleware.js
│   ├── models/
│   │   ├── user.model.js
│   │   └── history.model.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── ai.routes.js
│   │   └── history.routes.js
│   ├── services/
│   │   └── gemini.service.js
│   ├── app.js
│   └── server.js
├── .env
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

This project is a learning project, not production-ready.
