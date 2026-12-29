import admin from 'firebase-admin';

let isInitialized = false;

export function initFirebaseAdmin() {
  if (isInitialized) return admin;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') : undefined;

  if (projectId && clientEmail && privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey
      })
    });
    isInitialized = true;
    console.log('Firebase Admin SDK initialized with Service Account Credentials.');
  } else if (projectId) {
    admin.initializeApp({ projectId });
    isInitialized = true;
    console.log(`Firebase Admin SDK initialized for project '${projectId}'.`);
  } else {
    console.log('Firebase Admin credentials not set in environment. Running in standard JWT token mode.');
  }

  return admin;
}

export async function verifyFirebaseToken(idToken) {
  if (!idToken) return null;
  try {
    const fbAdmin = initFirebaseAdmin();
    if (isInitialized) {
      const decodedToken = await fbAdmin.auth().verifyIdToken(idToken);
      return decodedToken;
    }
  } catch (err) {
    console.warn('Firebase ID Token verification error:', err.message);
  }
  return null;
}
