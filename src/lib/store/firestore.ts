import type { Firestore } from "firebase-admin/firestore";
import type { Collections } from "../types";
import type { Name, Store, Tx, Where } from "./store";

/** New collections carry a prefix, so data from the first version stays untouched. */
const col = (c: Name) => `v2_${c}`;

// Firestore refuses `undefined`; optional fields are simply left out.
const clean = <T extends object>(doc: T) => JSON.parse(JSON.stringify(doc)) as T;

export class FirestoreStore implements Store {
  constructor(private db: Firestore) {}

  async get<C extends Name>(c: C, id: string) {
    const snap = await this.db.collection(col(c)).doc(id).get();
    return snap.exists ? (snap.data() as Collections[C]) : null;
  }

  async list<C extends Name>(c: C, where: Where<C> = {}, limit = 500) {
    let q = this.db.collection(col(c)).limit(limit);
    for (const [k, v] of Object.entries(where)) if (v !== undefined) q = q.where(k, "==", v);
    return (await q.get()).docs.map((d) => d.data() as Collections[C]);
  }

  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.runTransaction((t) =>
      fn({
        get: async <C extends Name>(c: C, id: string) => {
          const snap = await t.get(this.db.collection(col(c)).doc(id));
          return snap.exists ? (snap.data() as Collections[C]) : null;
        },
        set: (c, doc) => void t.set(this.db.collection(col(c)).doc(doc.id), clean(doc)),
        delete: (c, id) => void t.delete(this.db.collection(col(c)).doc(id)),
      }),
    );
  }
}
