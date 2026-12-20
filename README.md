# Rwanda School

Rwanda School is a React + Vite frontend with a Node.js + Express API and MongoDB.

## Technology

- Frontend: React 18, Vite, React Router, Axios, Firebase SDK
- Backend: Node.js 22, Express, Mongoose, JWT, Socket.IO
- Database: MongoDB (MongoDB Atlas for hosted deployments)
- Frontend hosting: Firebase Hosting
- API hosting: Render

## Requirements

- Node.js 22+
- npm
- MongoDB locally, or a MongoDB Atlas database
- Firebase CLI for Firebase Hosting deployment

## Local development

Start the API:

```bash
cd backend
npm install
npm start
```

The API listens on `http://localhost:8080` by default. Health check: `http://localhost:8080/api/health`.

In another terminal, start the frontend:

```bash
cd frontend
npm install
npm run dev
```

Vite serves the frontend at the local URL printed in the terminal (normally `http://localhost:5173`).

## Environment variables

Backend (set in Render or `backend/.env` for local development):

- `MONGODB_URI`: MongoDB connection string.
- `JWT_SECRET`: long, random secret; keep it private.
- `JWT_EXPIRATION_MS`: token lifetime in milliseconds.
- `CLIENT_ORIGIN`: one permitted browser origin.
- `CLIENT_ORIGINS`: optional comma-separated list of additional permitted browser origins.

Frontend:

- `VITE_API_URL`: API base URL, including the `/api` suffix. The current Render API URL is `https://rwanda-school-api-2q1t.onrender.com/api`.

Never commit real database credentials or JWT secrets.

## Deploy the API to Render

The repository includes `render.yaml` for a Node.js web service rooted at `backend`. The service uses:

- Build command: `npm ci`
- Start command: `npm start`
- Health check: `/api/health`

Set `MONGODB_URI` and `JWT_SECRET` in the Render service environment. Set `CLIENT_ORIGIN` to the Firebase Hosting domain, or use `CLIENT_ORIGINS` for multiple domains (comma-separated). Keep any existing frontend origin that still needs API access.

## Deploy the frontend to Firebase Hosting

The repository's `.firebaserc` selects the Firebase project already configured by the frontend source: `rwanda-interconnect`. Confirm that this is the intended Firebase project before deploying.

1. Install the Firebase CLI and sign in:

   ```bash
   npm install -g firebase-tools
   firebase login
   ```

2. From the repository root, deploy Hosting:

   ```bash
   firebase deploy --only hosting
   ```

The `firebase.json` predeploy hook installs frontend dependencies and runs the Vite production build. Hosting publishes `frontend/dist` and rewrites application routes to `index.html`.

The Firebase project’s default domains are `https://rwanda-interconnect.web.app` and `https://rwanda-interconnect.firebaseapp.com`; add a custom domain to `CLIENT_ORIGINS` in Render if you use one.

## Existing Render frontend

A Render static site named `rwanda-school-frontend` is already configured for this repository. These Firebase files do not delete or disable it. You can keep it as a fallback until Firebase Hosting is verified.

## API overview

The API exposes authentication, profiles, internships, applications, companies, trades, schools, messaging, notifications, uploads, verification, and administration routes under `/api`.
