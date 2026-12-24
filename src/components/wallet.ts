import { SendError, send } from "./form";

/** The parts of the CIP-30 wallet interface that we use. */
type Api = {
  getNetworkId(): Promise<number>;
  getRewardAddresses(): Promise<string[]>;
  getChangeAddress(): Promise<string>;
  getUtxos(): Promise<string[] | null>;
  signData(address: string, payload: string): Promise<{ signature: string; key: string }>;
  signTx(tx: string, partial: boolean): Promise<string>;
};
type Extension = { name: string; icon?: string; apiVersion?: string; enable(): Promise<Api> };
export type WalletOption = { id: string; name: string; icon?: string };

const extensions = () => (window as unknown as { cardano?: Record<string, Extension> }).cardano ?? {};

export function installedWallets(): WalletOption[] {
  const seen = new Set<string>();
  return Object.entries(extensions())
    .filter(([, w]) => w && typeof w === "object" && typeof w.enable === "function" && w.apiVersion && w.name)
    .filter(([, w]) => !seen.has(w.name) && seen.add(w.name))
    .map(([id, w]) => ({ id, name: w.name, icon: w.icon?.startsWith("data:image/") ? w.icon : undefined }));
}

/** Wallets report "the person said no" in several shapes. */
function readable(error: unknown): Error {
  if (error instanceof SendError) return error;
  const e = error as { code?: number; info?: string; message?: string };
  const text = `${e?.info ?? ""} ${e?.message ?? ""}`;
  if (e?.code === 2 || e?.code === 3 || e?.code === -3 || /declin|reject|cancel|refus/i.test(text)) return new SendError("You cancelled the request in your wallet. Nothing was sent.");
  return new SendError("The wallet did not answer. Unlock it, then try again.");
}

async function connect(id: string): Promise<Api> {
  const api = await extensions()[id].enable();
  if ((await api.getNetworkId()) !== 0) throw new SendError("Your wallet is on mainnet. Switch it to the Preprod test network, then try again.");
  return api;
}

const toHex = (text: string) => Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, "0")).join("");

async function prove(id: string, purpose: "signin" | "link") {
  try {
    const api = await connect(id);
    const [stake] = await api.getRewardAddresses();
    if (!stake) throw new SendError("This wallet did not share a staking address.");
    const address = purpose === "link" ? await api.getChangeAddress() : undefined;
    const { challengeId, message } = await send<{ challengeId: string; message: string }>("/api/wallet/challenge", { purpose, stake, address });
    const { signature, key } = await api.signData(stake, toHex(message));
    return { challengeId, signature, key };
  } catch (error) {
    throw readable(error);
  }
}

export const signInWithWallet = async (id: string) => void (await send("/api/auth/wallet", await prove(id, "signin")));
export const linkWallet = async (id: string) => void (await send("/api/wallet", await prove(id, "link")));

export async function payPledge(id: string, programId: string, quantity: number): Promise<string> {
  try {
    const api = await connect(id);
    const [changeAddress, utxos] = [await api.getChangeAddress(), (await api.getUtxos()) ?? []];
    const pledge = await send<{ id: string; tx: string }>("/api/pledges", { programId, quantity, changeAddress, utxos: utxos.slice(0, 200) });
    const witness = await api.signTx(pledge.tx, true);
    await send(`/api/pledges/${pledge.id}`, { witness });
    return pledge.id;
  } catch (error) {
    throw readable(error);
  }
}
