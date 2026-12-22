# Changelog

## 1.0.0

AI Coding Instructor's first stable release lets you ask coding questions, follow up on answers, and resume saved chats.

- Explain, debug, and improve JavaScript, Java, and Python code through the analysis API.
- Browse history by conversation, continue a chat, and copy code from answers. Older standalone answers remain available.
- Retry failed questions. Gemini requests have a 45-second deadline shared across retries and fallback models.
- Run locally with Express and Docker Compose for MongoDB. Automated checks use a temporary database and simulated Gemini responses.

### Setup and upgrade

Follow the README for first-time setup. Existing installs need a MongoDB URI, Gemini API key, and JWT secret of at least 32 characters. Changing the secret signs users out. For a separately hosted frontend, configure CORS_ORIGINS on the server and API_BASE_URL in the frontend. No database migration is required.
