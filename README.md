# Mellow frontend

This branch contains the React/Vite frontend only. The API source is maintained in the `backend` branch. Full-stack project documentation is available on `main`.

## Run locally

Requirements: Node.js 20.19+ and a running API from the `backend` branch.

```sh
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend uses `http://localhost:5001/api` by default. Set `VITE_API_URL` and `VITE_SOCKET_URL` in `frontend/.env` if the API uses a different address.

Run `npm run lint` and `npm run build` from `frontend/` to validate the app.
