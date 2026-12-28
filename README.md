# mellow. — real-time chat

A small, responsive MERN chat starter with persisted one-to-one conversations, live messages, typing indicators, presence, and read receipts.

## Run locally

Requirements: Node.js 20.19+ and MongoDB (local or Atlas).

1. Start MongoDB locally, or create an Atlas database and copy its connection string.
2. In `backend/`, copy `.env.example` to `.env` and set `MONGODB_URI` and a long random `JWT_SECRET`.
3. In one terminal:

   ```sh
   cd backend
   npm install
   npm run dev
   ```

4. In a second terminal:

   ```sh
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```

5. Open the Vite URL (normally `http://localhost:5173`) and register two accounts in separate browsers to try real-time chat.

The backend connects to MongoDB before it begins listening. Check `http://localhost:5001/api/health` for API and database status. Keep `.env` files private; only `.env.example` belongs in source control.

## Included

- Email/password registration and login, bcrypt password hashing, and 7-day JWT sessions.
- Account settings for display name, bio, profile picture uploads (no configured size limit), and password changes (current password required); email remains read-only until verification is configured.
- Protected REST endpoints and authenticated Socket.IO connections.
- Direct conversations and messages stored in MongoDB before the sender receives success.
- Live message delivery, typing indicators, online presence, persistent last-seen timestamps, and read receipts.
- Private JPEG/PNG/GIF/WebP/AVIF profile pictures with no configured size limit, plus PDF, TXT/CSV, Office document, and ZIP attachments (10 MB per file) with authenticated downloads.
- Searchable emoji picker, user and message/file search, responsive conversation list/chat UI, and Postman collection.
- Automatic light/dark colors based on the operating system's appearance preference.
- Resizable conversation sidebar; its width is saved in the browser and can also be adjusted with the keyboard.
- Per-user conversation controls: contact details, mute marker, blocking, clear history, and delete-for-me. Blocking is enforced for REST and Socket.IO message sends.
- Helmet, CORS allow-list, MongoDB operator sanitization, request-size limit, and auth rate limiting.

This starter intentionally focuses on the complete one-to-one messaging flow. Email OTP/password recovery, groups, reactions, forwarding, and browser notifications are not wired yet.

## Frontend structure

The React frontend is organized by feature so UI and behavior can be changed without editing one large entry component:

```text
frontend/src/
├── App.jsx
├── components/                 # Shared UI, including the app brand logo
├── features/
│   ├── auth/                   # Sign-in and registration
│   ├── chat/                   # Workspace shell and conversation sidebar
│   ├── conversations/          # Conversation settings and user search
│   ├── messages/               # Message list, composer, attachments, and search
│   └── profile/                # Avatars, account settings, and profile photos
├── services/                   # API client and connection configuration
└── utils/                      # Shared formatting helpers
```

`App.jsx` handles the session gate. `features/chat/ChatWorkspace.jsx` composes the authenticated workspace, while feature components and hooks own their UI and behavior.

## API and Postman

Import [`postman/Chatterbox.postman_collection.json`](./postman/Chatterbox.postman_collection.json) into Postman. Set `baseUrl` to `http://localhost:5001`; run **Register** or **Login** first. The collection stores the returned JWT in `{{token}}` automatically. Set `recipientId` to another registered user's MongoDB ID before **Create conversation**.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API/database health |
| `POST` | `/api/auth/register` | Create account |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Current authenticated user |
| `PATCH` | `/api/auth/profile` | Update name/bio, change password, upload/remove profile picture (multipart; no configured picture size limit) |
| `GET` | `/api/users/:id/avatar` | Authenticated profile picture |
| `GET` | `/api/users?search=jamie` | Search users by name/email |
| `GET` | `/api/conversations` | List conversations |
| `POST` | `/api/conversations` | Find/create direct conversation (`{ "userId": "..." }`) |
| `GET` | `/api/conversations/:id/messages` | Fetch latest 60 messages |
| `GET` | `/api/conversations/:id/search?q=hello` | Search message text and attachment names (up to 50 matches) |
| `PATCH` | `/api/conversations/:id/settings` | Update caller's mute/block state (`{ "muted": true, "blocked": false }`) |
| `DELETE` | `/api/conversations/:id/messages` | Clear history for the authenticated user only |
| `DELETE` | `/api/conversations/:id` | Hide/delete the conversation for the authenticated user only |
| `POST` | `/api/conversations/:id/messages` | Persist and broadcast a message (`{ "text": "Hello" }`) |
| `POST` | `/api/conversations/:id/attachments` | Upload one image/document (multipart `file`, optional `text`; max 10 MB) |
| `GET` | `/api/messages/:messageId/attachments/:attachmentId` | Authenticated attachment download |

Authenticated socket events use the same JWT as the REST API:

- Client emits `message:send` with `{ conversationId, text }`; the acknowledgement returns only after MongoDB saves it.
- Client emits `typing:update` and `messages:read`.
- Server emits `message:new`, `typing:update`, `messages:read`, `presence:update`, and `presence:snapshot`.

Conversation clearing and deletion do not remove shared MongoDB message records: a per-user timestamp hides that user's earlier history and attachment downloads, while deletion also hides the conversation from their list. A later message makes it visible again. Muting is stored per user and marked in the conversation list; this starter does not yet provide push/browser notifications.

## Configuration

Backend: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`. Frontend: `VITE_API_URL`, `VITE_SOCKET_URL`. Frontend env values are public build-time URLs, never secrets.
