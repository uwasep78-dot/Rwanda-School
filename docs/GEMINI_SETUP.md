# Gemini AI setup

The backend exposes an authenticated AI endpoint at `POST /api/ai/chat`.

## Render environment

Set these variables on the Render backend service:

- `GEMINI_API_KEY`: create an API key in Google AI Studio and enter it directly in Render's Environment page. Never commit it to Git or send it in chat.
- `GEMINI_MODEL`: optional; defaults to `gemini-2.5-flash`.

The existing admin bootstrap variable `ADMIN_EMAIL` is separate from Gemini configuration. The existing account password remains stored as a password hash in MongoDB; do not add an admin password to Render.

## Request

Send a valid Rwanda School bearer token:

```http
POST /api/ai/chat
Authorization: Bearer <your-session-token>
Content-Type: application/json

{"message":"Explain how to prepare for an internship interview."}
```

The response contains an `answer` and the model name. Requests are limited to 10 per authenticated IP per minute, and message length is limited to 4,000 characters.
