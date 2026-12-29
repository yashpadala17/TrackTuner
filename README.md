# TrackTuner

KG Reddy College Bus Tracking Platform (`client/` React + Vite frontend, `server/` Node.js + Express + SQLite backend).

## Local Setup

1. **Backend (`server/`)**
   - Copy `server/.env.example` to `server/.env` and set a strong `JWT_SECRET` (plus Firebase Admin variables if using Firebase token verification).
   - Install & run:
     ```bash
     cd server
     npm install
     npm start
     ```
   - Create an admin account (credentials via env vars or CLI args):
     ```bash
     node scripts/createAdmin.js "Admin Name" "admin@example.com" "+91 0000000000" "StrongPassword"
     ```

2. **Frontend (`client/`)**
   - Copy `client/.env.example` to `client/.env` and fill in your Firebase and Google Maps keys (leave `VITE_API_URL` unset locally to use Vite's `/api` proxy to `http://localhost:5000`).
   - Install & run:
     ```bash
     cd client
     npm install
     npm run dev
     ```

## Deployment

### Backend on Render
- Use the included `render.yaml` Blueprint (or create a Web Service with Root Directory `server`, Build Command `npm install`, Start Command `npm start`, Health Check Path `/api/health`).
- Note: Render persistent disks require a paid instance plan. Set `DATABASE_PATH=/var/data/tracktuner.db` when a disk is attached so SQLite data survives restarts.
- Set environment variables:
  - `NODE_ENV=production`
  - `JWT_SECRET` (strong random string)
  - `ALLOWED_ORIGIN` (your Vercel frontend URL, e.g. `https://tracktuner.vercel.app`)
  - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (or `FIREBASE_SERVICE_ACCOUNT_JSON`)

### Frontend on Vercel
- Import this GitHub repository in Vercel.
- Set **Root Directory** to `client`.
- Build Command: `npm run build` | Output Directory: `dist`. (`client/vercel.json` handles SPA routing.)
- Set environment variables:
  - `VITE_API_URL` (your Render backend URL, e.g. `https://tracktuner-api.onrender.com/api`)
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`
  - `VITE_GOOGLE_MAPS_API_KEY`
- Add your Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.
