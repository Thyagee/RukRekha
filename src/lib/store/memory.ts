import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Collections } from "../types";
import type { Name, Store, Tx, Where } from "./store";

type Tables = Map<Name, Map<string, unknown>>;

/** Keeps data in memory, and in one JSON file when a path is given. */
export class MemoryStore implements Store {
  private tables: Tables = new Map();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private file?: string, seed?: Partial<{ [C in Name]: Collections[C][] }>) {
    for (const [name, docs] of Object.entries(seed ?? {})) {
      this.tables.set(name as Name, new Map((docs as { id: string }[]).map((d) => [d.id, d])));
    }
  }

  private version = 0;

  /** Picks up changes made by the command line tools while the site runs. */
  private load() {
    const version = this.file ? (statSync(this.file, { throwIfNoEntry: false })?.mtimeMs ?? 0) : 0;
    if (!this.file || version === this.version) return;
    this.version = version;
    this.tables.clear();
    const raw = readFileSync(this.file, "utf8");
    for (const [name, docs] of Object.entries(JSON.parse(raw) as Record<string, Record<string, unknown>>)) {
      this.tables.set(name as Name, new Map(Object.entries(docs)));
    }
  }

  private save() {
    if (!this.file) return;
    const plain = Object.fromEntries([...this.tables].map(([n, t]) => [n, Object.fromEntries(t)]));
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify(plain, null, 1));
    renameSync(`${this.file}.tmp`, this.file);
    this.version = statSync(this.file).mtimeMs;
  }

  private table(c: Name) {
    this.load();
    let t = this.tables.get(c);
    if (!t) this.tables.set(c, (t = new Map()));
    return t;
  }

  async get<C extends Name>(c: C, id: string) {
    const doc = this.table(c).get(id);
    return doc ? (structuredClone(doc) as Collections[C]) : null;
  }

  async list<C extends Name>(c: C, where: Where<C> = {}, limit = 500) {
    const tests = Object.entries(where).filter(([, v]) => v !== undefined);
    const found: Collections[C][] = [];
    for (const doc of this.table(c).values()) {
      if (found.length >= limit) break;
      if (tests.every(([k, v]) => (doc as Record<string, unknown>)[k] === v)) {
        found.push(structuredClone(doc) as Collections[C]);
      }
    }
    return found;
  }

  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    const run = async () => {
      const writes: (() => void)[] = [];
      const tx: Tx = {
        get: (c, id) => {
          if (writes.length) throw new Error("Read after write in a transaction");
          return this.get(c, id);
        },
        set: (c, doc) => {
          const copy = JSON.parse(JSON.stringify(doc)) as { id: string };
          writes.push(() => this.table(c).set(copy.id, copy));
        },
        delete: (c, id) => {
          writes.push(() => this.table(c).delete(id));
        },
      };
      const result = await fn(tx);
      if (writes.length) {
        writes.forEach((w) => w());
        this.save();
      }
      return result;
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }
}
