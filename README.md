# TrackTuner

KG Reddy College Bus Tracking Platform — single unified web app (`client/` React + Vite frontend served directly by `server/` Node.js + Express + SQLite backend).

## Local Development

1. **Backend (`server/`)**
   - Copy `server/.env.example` to `server/.env` and set a strong `JWT_SECRET` (plus Firebase Admin variables if using Firebase token verification).
   - Run:
     ```bash
     npm run install:server
     npm start
     ```
   - Create an admin account:
     ```bash
     npm run create-admin -- "Admin Name" "admin@example.com" "+91 0000000000" "StrongPassword"
     ```

2. **Frontend (`client/`)**
   - Copy `client/.env.example` to `client/.env` and fill in your Firebase keys (leave `VITE_API_URL` unset locally so Vite proxies `/api` to `http://localhost:5000`).
   - Run:
     ```bash
     npm run install:client
     npm --prefix client run dev
     ```

## One-Service Deployment on Render (Recommended)

Both the React frontend and Express API deploy together under **one public Render URL**, so all `/api/*` requests use the same domain with zero CORS issues.

1. In Render, click **New → Blueprint** and select `yashpadala17/TrackTuner`.
2. Render automatically reads `render.yaml`:
   - **Build Command:** `npm run build` (installs server deps, client deps including dev deps for Vite, and builds `client/dist`)
   - **Start Command:** `npm start` (starts Express serving both `/api/*` and `client/dist`)
   - **Health Check Path:** `/api/health`
   - `JWT_SECRET` is auto-generated securely by Render.
3. Fill in the optional environment variables in Render when prompted:
   - **Admin bootstrap (recommended on Free tier where Shell isn't available):** `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD`
   - **Firebase Web SDK (for frontend login/register):** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`
   - **Firebase Admin SDK (for server-side ID token verification):** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
   - **Google Maps (optional):** `VITE_GOOGLE_MAPS_API_KEY`
4. After deployment finishes, add your live `https://<your-app>.onrender.com` domain to **Firebase Console → Authentication → Settings → Authorized domains**.

## Database Persistence (SQLite)

- **Render Free Plan (default in `render.yaml`):** Uses ephemeral disk storage. All data works while running, but **`tracktuner.db` resets whenever the service restarts, redeploys, or spins down** (if `ADMIN_EMAIL`/`ADMIN_PASSWORD` are set, the admin account is automatically re-created on boot).
- **Render Paid Persistent Storage (`starter` plan+):** Switch `plan: free` to `plan: starter`, set `DATABASE_PATH=/var/data/tracktuner.db`, and uncomment the `disk:` block in `render.yaml`. SQLite data then persists across restarts and redeploys.
- **Long-term production scale:** Migrate `server/db.js` from SQLite to a managed PostgreSQL database (e.g., Render Postgres, Supabase, or Neon).

## Split Deployment Alternative (Vercel + Render)

`client/vercel.json` is kept in the repository if you ever want to host `client/` separately on Vercel (set `VITE_API_URL` on Vercel and `ALLOWED_ORIGIN` on Render).
