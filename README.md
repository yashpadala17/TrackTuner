# TrackTuner

**KG Reddy College of Engineering & Technology — Campus Bus Tracking & Transportation Portal**

**Live App:** [https://tracktuner-production.up.railway.app](https://tracktuner-production.up.railway.app)  
**GitHub Repository:** [https://github.com/yashpadala17/TrackTuner](https://github.com/yashpadala17/TrackTuner)

TrackTuner is a full-stack web platform combining a **React + Vite** frontend and a **Node.js + Express + SQLite** backend deployed together under a single public domain.

---

## Features

- **Student Portal** — Live bus tracking on an interactive map, assigned route & boarding point details, travel/ETA estimates (OSRM + Haversine), and proximity/delay notifications.
- **Driver Portal** — Start/stop pickup & return trips, live GPS location pings, proximity alert triggers for approaching stops, delay reporting, breakdown alerts, and driver replacement requests.
- **Admin Dashboard** — Fleet overview metrics, approve/deactivate/delete pending student registrations with route & stop assignment, manage drivers, buses, routes, and boarding points.
- **Parent Portal** — View linked student transportation status, route, boarding point, and live bus location.
- **All Routes Explorer** — Browse campus bus routes, ordered boarding points, assigned buses, and driver contacts.
- **Authentication & RBAC** — Firebase Authentication Web SDK + server-side Firebase ID token verification (`firebase-admin` v14) and `bcrypt` + JWT role-based access control (`student`, `driver`, `admin`, `parent`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend (`client/`) | React 18, Vite 5, React Router, Leaflet / React-Leaflet, Lucide Icons, Firebase Web SDK |
| Backend (`server/`) | Node.js (ESM), Express 4, SQLite (`sqlite` + `sqlite3`), `jsonwebtoken`, `bcryptjs`, `firebase-admin` v14, `cors`, `dotenv` |
| Maps & Routing | Leaflet, OpenStreetMap, OSRM routing, Nominatim / Photon geocoding (optional Google Places via env var) |
| Hosting | Railway (unified service + persistent `/var/data` SQLite volume); Render Blueprint & Vercel config also included |

---

## Project Structure

```text
TrackTuner/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Navbar, BottomNav, MapView, TrackTunerLogo
│   │   ├── context/         # AuthContext (Firebase + backend JWT auth)
│   │   ├── pages/           # Login, Student, Driver, Admin, Parent, AllRoutes
│   │   ├── services/        # api.js, firebase.js, mapService.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js       # Dev proxy + optional Google Maps injection
│   ├── vercel.json          # SPA rewrite config (optional split deploy)
│   └── .env.example
├── server/                  # Express + SQLite backend API
│   ├── routes/              # auth, students, drivers, admin, parents, routes
│   ├── scripts/
│   │   └── createAdmin.js   # CLI helper to provision/update an admin account
│   ├── authMiddleware.js    # JWT verification & strict role checks
│   ├── db.js                # SQLite schema & DATABASE_PATH support
│   ├── firebaseAdmin.js     # Modular firebase-admin v14 token verification
│   ├── index.js             # Unified server (API + client/dist static hosting)
│   └── .env.example
├── package.json             # Root build/start/admin scripts
├── render.yaml              # Optional Render Blueprint config
└── .gitignore
```

---

## Environment Variables

Copy the example files locally — **never commit `.env` files, credentials, or `tracktuner.db`**.

### Backend (`server/.env`)
| Variable | Required | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | Yes | Strong random secret used to sign & verify API JWTs |
| `PORT` | No | Server port (defaults to `5000`; injected by Railway/Render) |
| `DATABASE_PATH` | No | SQLite file path (default `./tracktuner.db`; `/var/data/tracktuner.db` on Railway volume) |
| `NODE_ENV` | No | Set to `production` in deployed environments |
| `ALLOWED_ORIGIN` | No | Comma-separated extra CORS origins (same-domain requests work automatically) |
| `FIREBASE_PROJECT_ID` | Optional | Enables server-side Firebase ID token verification |
| `FIREBASE_CLIENT_EMAIL` | Optional | Firebase Admin service account email |
| `FIREBASE_PRIVATE_KEY` | Optional | Firebase Admin private key (`\n` escaped) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Optional | Alternative single-JSON service account secret |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PHONE` / `ADMIN_PASSWORD` | Optional | Provisions an initial admin account on startup if that email does not exist yet |

### Frontend (`client/.env` or build-time env vars)
| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Recommended | Firebase Web SDK API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Recommended | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Recommended | Firebase Project ID |
| `VITE_API_URL` | No | Leave unset for same-domain hosting or local proxy; set only for split hosting |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | Loads Google Maps Places script when provided |

---

## Local Development

1. **Install dependencies**
   ```bash
   npm run install:server
   npm run install:client
   ```
2. **Configure environment files**
   - Copy `server/.env.example` → `server/.env` and set a strong `JWT_SECRET`.
   - Copy `client/.env.example` → `client/.env` and fill in your Firebase keys (leave `VITE_API_URL` blank locally).
3. **Create an admin account**
   ```bash
   npm run create-admin -- "Admin Name" "admin@example.com" "+91 0000000000" "StrongPassword"
   ```
4. **Run the app**
   - **Unified production mode (single link):**
     ```bash
     npm run build
     npm start
     ```
     Open [http://localhost:5000](http://localhost:5000).
   - **Development mode with hot reload (two terminals):**
     ```bash
     npm --prefix server run dev
     npm --prefix client run dev
     ```
     Frontend runs at [http://localhost:3000](http://localhost:3000) and proxies `/api` to `http://localhost:5000`.

---

## Deployment

### Railway (Primary — Configured)
- **Live URL:** [https://tracktuner-production.up.railway.app](https://tracktuner-production.up.railway.app)
- **Build Command:** `npm run build`
- **Start Command:** `npm start`
- **Health Check:** `/api/health`
- **Persistent Storage:** Volume `tracktuner-data` mounted at `/var/data` with `DATABASE_PATH=/var/data/tracktuner.db` so SQLite data persists across restarts and redeploys.
- **Firebase:** Add `tracktuner-production.up.railway.app` under **Firebase Console → Authentication → Settings → Authorized domains**.

### Render / Vercel Alternatives
- **Render (single service):** Use the included `render.yaml` Blueprint (note: Render free tier uses ephemeral SQLite storage; upgrade to `starter` + uncomment `disk:` for persistence).
- **Split deploy (Vercel + Render):** Deploy `client/` using `client/vercel.json` (set `VITE_API_URL`) and `server/` on Render (set `ALLOWED_ORIGIN`).

---

## API Overview

| Group | Base Path | Notes |
| --- | --- | --- |
| Health | `GET /api/health` | Service status check |
| Auth | `/api/auth` | `POST /register`, `POST /login`, `GET /me` |
| Routes | `/api/routes` | Public route & boarding point listings |
| Students | `/api/students` | Dashboard, notifications, mark notification read (`student` role) |
| Drivers | `/api/drivers` | Dashboard, start/stop trip, delay/breakdown/change reports, GPS ping (`driver` role) |
| Admin | `/api/admin` | Overview metrics, student approval/management, drivers, buses, routes & stops (`admin` role) |
| Parents | `/api/parents` | Linked student tracking dashboard (`parent` role) |

---

## Security Notes

- All secrets (`JWT_SECRET`, Firebase private credentials, admin passwords, `.env` files) and local databases (`*.db`) are excluded via `.gitignore`.
- Backend rejects passwordless logins and untrusted client-supplied `firebaseUid` values; Firebase ID tokens are verified server-side via `firebase-admin` v14.
- Notification queries use parameterized SQL statements to prevent SQL injection.
- Express serves `404` JSON for unknown `/api/*` endpoints and falls back to `client/dist/index.html` for frontend routes.
