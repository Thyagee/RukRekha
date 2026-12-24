/** Writes .env.local for development: data on disk, certificates on the local devnet. */
import { MeshWallet } from "@meshsdk/core";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const secret = () => randomBytes(32).toString("hex");
const words = MeshWallet.brew(false, 256) as string[];
try {
  writeFileSync(
    ".env.local",
    [
      "# Made by npm run setup:local. For this computer only.",
      "DATA_BACKEND=local",
      `SESSION_SECRET=${secret()}`,
      `SENSOR_SECRET=${secret()}`,
      "CARDANO_NETWORK=devnet",
      `VERIFIER_MNEMONIC="${words.join(" ")}"`,
      "",
    ].join("\n"),
    { flag: "wx" },
  );
  console.log("Wrote .env.local. Next: npm run devnet, npm run verifier -- --top-up, npm run dev");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  console.log(".env.local already exists, so nothing was changed.");
}
