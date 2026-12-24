import "server-only";
import { join } from "node:path";
import { backend, env } from "../config";
import type { Store } from "./store";
import { MemoryStore } from "./memory";
import { sampleData } from "./sample";

// Next reloads modules in development; the store has to survive that.
const holder = globalThis as unknown as { rukrekhaStore?: Promise<Store> };

export function store(): Promise<Store> {
  return (holder.rukrekhaStore ??= open());
}

async function open(): Promise<Store> {
  switch (backend()) {
    case "firestore": {
      const [{ getFirestore }, { firebaseApp }, { FirestoreStore }] = await Promise.all([
        import("firebase-admin/firestore"),
        import("./firebase"),
        import("./firestore"),
      ]);
      return new FirestoreStore(getFirestore(firebaseApp()));
    }
    case "local":
      return new MemoryStore(join(env().LOCAL_DATA_DIR, "store.json"));
    case "sample":
      return new MemoryStore(undefined, sampleData());
  }
}
