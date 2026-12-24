/**
 * The verifier wallet signs and pays for certificates.
 *   npm run verifier               show its address, contract and balance
 *   npm run verifier -- --new      make a new wallet and print its 24 words
 *   npm run verifier -- --top-up   add test ADA on the local devnet
 */
import { MeshWallet } from "@meshsdk/core";
import { certificatePolicy } from "@/lib/cardano/certificate";
import { chain } from "@/lib/cardano/chain";

if (process.argv.includes("--new")) {
  const words = MeshWallet.brew(false, 256) as string[];
  const address = await new MeshWallet({ networkId: 0, key: { type: "mnemonic", words } }).getChangeAddress();
  console.log(`VERIFIER_MNEMONIC="${words.join(" ")}"\n\nAddress to fund with test ADA:\n${address}\n`);
  console.log("Keep the words secret, and use this wallet for nothing else.");
} else {
  const c = await chain();
  if (process.argv.includes("--top-up")) {
    if (c.network !== "devnet") throw new Error("Top-up only works on the devnet. Use the Cardano testnet faucet for preprod.");
    const res = await fetch("http://localhost:10000/local-cluster/api/addresses/topup", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: c.address, adaAmount: 1000 }),
    });
    if (!res.ok) throw new Error(`Top-up failed: ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  const utxos = await c.provider.fetchAddressUTxOs(c.address);
  const lovelace = utxos.flatMap((u) => u.output.amount).filter((a) => a.unit === "lovelace").reduce((n, a) => n + BigInt(a.quantity), 0n);
  console.log(`Network:   ${c.network}\nAddress:   ${c.address}\nPolicy id: ${certificatePolicy(c.keyHash).policyId}\nBalance:   ${Number(lovelace) / 1e6} test ADA`);
}
