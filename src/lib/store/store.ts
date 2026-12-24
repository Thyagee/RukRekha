import type { Collections } from "../types";

export type Name = keyof Collections;
export type Where<C extends Name> = Partial<Collections[C]>;

export interface Tx {
  get<C extends Name>(c: C, id: string): Promise<Collections[C] | null>;
  /** Writes the whole document. All reads must come before the first write. */
  set<C extends Name>(c: C, doc: Collections[C]): void;
  delete(c: Name, id: string): void;
}

/**
 * The only door to stored data. Every write goes through a transaction, so
 * "read, decide, write" is safe when two requests arrive together.
 */
export interface Store {
  get<C extends Name>(c: C, id: string): Promise<Collections[C] | null>;
  /** Equality filters only, which Firestore serves without custom indexes. */
  list<C extends Name>(c: C, where?: Where<C>, limit?: number): Promise<Collections[C][]>;
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}
