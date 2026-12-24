import "server-only";
import { z } from "zod";

/**
 * All configuration is read here. Nothing is required: whatever is missing
 * switches the matching feature off, so the public pages always work.
 */
const optional = z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().optional());

const schema = z.object({
  DATA_BACKEND: z.preprocess((v) => v || undefined, z.enum(["firestore", "local", "sample"]).optional()),
  LOCAL_DATA_DIR: z.preprocess((v) => v || undefined, z.string().default(".data")),
  FIREBASE_SERVICE_ACCOUNT: optional,
  FIREBASE_PROJECT_ID: optional,
  FIREBASE_STORAGE_BUCKET: optional,
  FIRESTORE_EMULATOR_HOST: optional,
  SESSION_SECRET: z.preprocess(
    (v) => v || undefined,
    z.string().min(32, "SESSION_SECRET needs at least 32 characters").optional(),
  ),
  SENSOR_SECRET: z.preprocess(
    (v) => v || undefined,
    z.string().min(32, "SENSOR_SECRET needs at least 32 characters").optional(),
  ),
  RECAPTCHA_SITE_KEY: optional,
  RECAPTCHA_SECRET_KEY: optional,
  // Mainnet is left out on purpose: this project never handles real money.
  CARDANO_NETWORK: z.preprocess((v) => v || undefined, z.enum(["preprod", "preview", "devnet"]).default("preprod")),
  BLOCKFROST_PROJECT_ID: optional,
  DEVNET_API_URL: z.preprocess((v) => v || undefined, z.url().default("http://localhost:8080/api/v1")),
  VERIFIER_MNEMONIC: optional,
  TREASURY_ADDRESS: optional,
  SITE_URL: z.preprocess((v) => v || undefined, z.url().optional()),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const lines = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
      throw new Error(`Configuration problem:\n${lines.join("\n")}`);
    }
    if (parsed.data.DATA_BACKEND === "local" && process.env.VERCEL) {
      throw new Error("DATA_BACKEND=local writes to disk and cannot be used on Vercel");
    }
    cached = parsed.data;
  }
  return cached;
}

export type Backend = "firestore" | "local" | "sample";

export function backend(): Backend {
  const e = env();
  if (e.DATA_BACKEND) return e.DATA_BACKEND;
  return e.FIREBASE_SERVICE_ACCOUNT || e.FIRESTORE_EMULATOR_HOST ? "firestore" : "sample";
}

export function features() {
  const e = env();
  const stores = backend() !== "sample";
  const accounts = stores && Boolean(e.SESSION_SECRET);
  const provider = e.CARDANO_NETWORK === "devnet" || Boolean(e.BLOCKFROST_PROJECT_ID);
  return {
    sample: !stores,
    accounts,
    photos: accounts && (backend() === "local" || Boolean(e.FIREBASE_STORAGE_BUCKET)),
    chain: accounts && provider && Boolean(e.VERIFIER_MNEMONIC),
    sensors: stores && Boolean(e.SENSOR_SECRET),
  };
}

export function siteUrl(): string {
  const e = env();
  if (e.SITE_URL) return e.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
