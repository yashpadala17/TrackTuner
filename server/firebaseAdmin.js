import { initializeApp, cert, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

let isInitialized = false;
let hasLoggedNotConfigured = false;

function resolveFirebaseConfig() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountJson) {
    try {
      const parsed = JSON.parse(serviceAccountJson);
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          credential: cert({
            projectId: parsed.project_id,
            clientEmail: parsed.client_email,
            privateKey: parsed.private_key.replace(/\\n/g, '\n')
          }),
          projectId: parsed.project_id,
          mode: 'service_account_json'
        };
      }
    } catch (err) {
      console.error('Invalid FIREBASE_SERVICE_ACCOUNT_JSON format:', err.message);
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;

  if (projectId && clientEmail && privateKey) {
    return {
      credential: cert({
        projectId,
        clientEmail,
        privateKey
      }),
      projectId,
      mode: 'service_account'
    };
  }

  if (projectId) {
    return {
      projectId,
      mode: 'project_id'
    };
  }

  return null;
}

export function isFirebaseAdminConfigured() {
  return Boolean(resolveFirebaseConfig());
}

export function initFirebaseAdmin() {
  if (isInitialized && getApps().length > 0) {
    return getApp();
  }

  if (getApps().length > 0) {
    isInitialized = true;
    return getApp();
  }

  const config = resolveFirebaseConfig();
  if (!config) {
    if (!hasLoggedNotConfigured) {
      console.log('Firebase Admin credentials not set in environment. Running in standard JWT + bcrypt mode.');
      hasLoggedNotConfigured = true;
    }
    return null;
  }

  const app = config.credential
    ? initializeApp({ credential: config.credential, projectId: config.projectId })
    : initializeApp({ projectId: config.projectId });

  isInitialized = true;
  if (config.mode === 'project_id') {
    console.log(`Firebase Admin SDK initialized for project '${config.projectId}'.`);
  } else {
    console.log('Firebase Admin SDK initialized with Service Account Credentials.');
  }

  return app;
}

export async function verifyFirebaseToken(idToken) {
  if (!idToken || typeof idToken !== 'string') return null;

  try {
    const app = initFirebaseAdmin();
    if (!app) return null;

    const decodedToken = await getAuth(app).verifyIdToken(idToken);
    return decodedToken;
  } catch (err) {
    console.warn('Firebase ID Token verification error:', err.message);
    return null;
  }
}
