# Mellow backend

This branch contains the Node.js API and Postman collection only. The React frontend is maintained in the `frontend` branch. Full-stack project documentation is available on `main`.

## Run locally

Requirements: Node.js 20.19+ and MongoDB (local or Atlas).

```sh
cd backend
cp .env.example .env
npm install
npm run dev
```

Set `MONGODB_URI` and a random `JWT_SECRET` of at least 32 characters in `backend/.env`. The API listens on port 5001 by default; configure `CLIENT_URL` if the frontend uses a different origin.

Check `http://localhost:5001/api/health` for API and database status.

## Postman

Import `postman/Chatterbox.postman_collection.json` to try the API. Set `baseUrl` to `http://localhost:5001`.
