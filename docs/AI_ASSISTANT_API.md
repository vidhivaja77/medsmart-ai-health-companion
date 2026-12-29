# MedSmart AI Assistant API contract

The React page at `/ai-assistant` is a frontend client only. The repository currently has no Express API, MongoDB connection, OCR service, or AI model integration. With no API available it shows a connection error and does not return canned answers or save conversations in browser storage.

## Frontend configuration and authentication

Set `VITE_API_BASE_URL` in a local `.env` file to the backend **origin** (do not add `/api`). Leave it empty if `/api` is reverse-proxied on the frontend origin. Restart Vite after changing environment variables. See `.env.example`.

Requests use `credentials: 'include'` for a future secure, same-site HttpOnly session cookie. The API service also exports `configureAiAccessTokenProvider(() => token)` for an existing secure auth provider to supply a real short-lived access token. The current local demo session is not sent as identity and is not an API credential. The browser never sends a user ID; the backend must derive identity from the verified session/token.

## Endpoints

All endpoints require authenticated users. The backend must scope every query by the authenticated user and check conversation ownership on get, delete, and chat continuation.

### `POST /api/ai/chat`

Request:

```json
{ "message": "Explain my prescription", "conversationId": "optional-existing-id" }
```

For a new chat, omit `conversationId`. Response:

```json
{
  "conversationId": "conversation-id",
  "reply": "AI generated response",
  "conversation": {
    "id": "conversation-id",
    "title": "Prescription question",
    "messages": [
      { "id": "message-id", "role": "user", "content": "Explain my prescription", "createdAt": "ISO-8601" },
      { "id": "message-id-2", "role": "assistant", "content": "AI generated response", "createdAt": "ISO-8601" }
    ]
  }
}
```

The backend saves both messages and the conversation. It can omit `conversation.messages`; the UI then uses `reply` for the immediate response. Return `401` for expired/missing authentication, `403` for a conversation not owned by this user, and a suitable `5xx` on model/provider errors.

### `GET /api/ai/conversations`

Response: `{ "conversations": [{ "id": "...", "title": "...", "updatedAt": "ISO-8601" }] }`. Return only conversations belonging to the authenticated user.

### `GET /api/ai/conversations/:id`

Response: `{ "conversation": { "id": "...", "title": "...", "messages": [{ "id": "...", "role": "user|assistant", "content": "...", "createdAt": "ISO-8601" }] } }`. Enforce ownership and return `404` or `403` for inaccessible records.

### `DELETE /api/ai/conversations/:id`

Delete only a conversation owned by the authenticated user. A `204 No Content` or JSON success response is accepted.

## Backend responsibilities

Implement this API with Express and Mongoose models for users, conversations, and timestamped messages. Keep MongoDB credentials and AI provider keys in backend environment variables. Authenticate users with the production auth system, validate input/size/rate limits, and use ownership-filtered database queries. Retrieve only the minimum relevant medicines, actual OCR text, user-provided history, and same-conversation messages needed for a request; never trust browser-supplied user IDs or send the full database to the model. Use a server-side medical safety prompt, avoid unsupported prescription or history claims, do not prescribe or alter doses, and direct emergency symptoms to local emergency services. Conversation data is sensitive and must not be stored in frontend localStorage.

## Run and verify the frontend

Run `npm run dev`, sign in to the local MedSmart demo, then open `/ai-assistant`. Without the backend, the page shows an unavailable/unauthorized state; submitting a question makes a real API request and shows the connection error rather than a simulated answer. The same frontend can be tested against a running backend by setting `VITE_API_BASE_URL` and configuring its credentialed session/CORS policy.
