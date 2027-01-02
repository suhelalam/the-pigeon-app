import "server-only";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const env = process.env;
const emulated = () => !!(env.FIREBASE_AUTH_EMULATOR_HOST || env.FIRESTORE_EMULATOR_HOST);

export const firebaseReady = () => !!(env.FIREBASE_PROJECT_ID && env.FIREBASE_API_KEY && env.FIREBASE_AUTH_DOMAIN);

/** These three identify the project to Google and are public by design. They grant nothing by themselves. */
export const publicFirebaseConfig = () => ({
  apiKey: env.FIREBASE_API_KEY!,
  authDomain: env.FIREBASE_AUTH_DOMAIN!,
  projectId: env.FIREBASE_PROJECT_ID!,
  emulator: env.FIREBASE_AUTH_EMULATOR_HOST,
});
export type PublicFirebaseConfig = ReturnType<typeof publicFirebaseConfig>;

/** Hosts with no place for a key file pass the key itself. Otherwise Google finds it, usually through GOOGLE_APPLICATION_CREDENTIALS. */
function credential() {
  const key = env.FIREBASE_SERVICE_ACCOUNT;
  if (!key) return applicationDefault();
  try {
    return cert(JSON.parse(key));
  } catch {
    // The original error can quote the key, so it must not reach the logs.
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not a valid service account key. Paste the whole JSON file.");
  }
}

function app(): App {
  const [existing] = getApps();
  if (existing) return existing;
  const projectId = env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not set");
  // The emulators accept forged sign-ins, so they must never be mixed with a real project.
  if (emulated() && !projectId.startsWith("demo-")) throw new Error("Firebase emulators only work with a project id that starts with demo-");
  if (emulated()) console.warn("[pigeon] Using Firebase emulators. Anyone can sign in as anyone. For testing only.");
  return initializeApp(emulated() ? { projectId } : { projectId, credential: credential() });
}

export const adminAuth = () => getAuth(app());
export const adminDb = () => getFirestore(app());
