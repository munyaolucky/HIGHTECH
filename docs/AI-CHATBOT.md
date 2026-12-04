# Public chatbot AI

The public chatbot keeps approved-article retrieval in the browser. When a
question has a related published article but the local match is below the
confidence threshold, the client can request a server-generated answer from
`POST /api/public/chatbot/answer`. The server validates the article ID against
published institutional seed content; clients cannot supply or alter the
article context sent to the model.

## Configuration

Set `GEMINI_API_KEY` in server-side environment configuration. Never use
`VITE_GEMINI_API_KEY`, put provider credentials in browser storage, or commit a
real key. Without a server key, the endpoint responds with
`AI_PROVIDER_UNAVAILABLE` and the chatbot falls back to its approved local
knowledge response.

## Privacy and limits

Before a request reaches Gemini, the server removes matching email addresses,
Kenyan phone numbers, college registration references, and 7–9 digit numeric
identifiers. The request includes the redacted question, language, and the
matched published article. Questions requesting personal account data are
rejected instead of forwarded. Chat history remains in browser storage, so
visitors should not enter passwords or private account details.

The public endpoint currently permits 20 requests per minute per client IP in
each server process. This in-memory limit is not shared across instances or
restarts; configure an edge-level or distributed limit before using multiple
production instances. Persistent per-user token quotas and AI usage records
are not implemented yet.

The model is instructed to answer only from the approved article, with a
512-token output cap. If the article does not support an answer, it must direct
the visitor to an institutional office rather than inventing policy or
payment details.
