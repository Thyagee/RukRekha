import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { env } from "../config";

export function firebaseApp(): App {
  const [existing] = getApps();
  if (existing) return existing;
  const e = env();
  const storageBucket = e.FIREBASE_STORAGE_BUCKET;
  if (!e.FIREBASE_SERVICE_ACCOUNT) {
    return initializeApp({ projectId: e.FIREBASE_PROJECT_ID ?? "rukrekha-local", storageBucket });
  }
  const raw = e.FIREBASE_SERVICE_ACCOUNT.startsWith("{")
    ? e.FIREBASE_SERVICE_ACCOUNT
    : Buffer.from(e.FIREBASE_SERVICE_ACCOUNT, "base64").toString("utf8");
  let account: { project_id?: string };
  try {
    account = JSON.parse(raw);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT must be the key file's JSON, plain or base64");
  }
  return initializeApp({ credential: cert(account as Parameters<typeof cert>[0]), projectId: account.project_id, storageBucket });
}
