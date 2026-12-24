/** A clean data folder with one reviewer and one programme. */
import { rmSync } from "node:fs";
import { chain } from "@/lib/cardano/chain";
import { features } from "@/lib/config";
import { createAccount } from "@/lib/services/accounts";
import { createProgram } from "@/lib/services/programs";
import { store } from "@/lib/store";

rmSync("test-results/data", { recursive: true, force: true });
const reviewer = await createAccount({ name: "Reviewer", organisation: undefined, email: "reviewer@example.com", password: "reviewer-password", intent: "plant" });
await (await store()).transaction(async (tx) => tx.set("accounts", { ...reviewer, admin: true }));
await createProgram({ name: "Lagoon edge", summary: "Mangroves for the test lagoon.", district: "Puttalam", lat: 8.236, lng: 79.768, species: ["mangrove"], goal: 100, adaPerTree: 4 });
if (features().chain) {
  const { address } = await chain();
  await fetch("http://localhost:10000/local-cluster/api/addresses/topup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address, adaAmount: 500 }) });
}
