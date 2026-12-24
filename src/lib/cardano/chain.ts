import "server-only";
import {
  BlockfrostProvider,
  customNetwork,
  deserializeAddress,
  MeshWallet,
  YaciProvider,
  type IEvaluator,
  type IFetcher,
  type ISubmitter,
} from "@meshsdk/core";
import { TxBuilder } from "@meshsdk/transaction";
import { env, features } from "../config";
import { Problem } from "../problem";

export type ChainNetwork = "preprod" | "preview" | "devnet";
type Provider = IFetcher & ISubmitter & Partial<IEvaluator>;

export type TxSighting = { at: string; valid: boolean };

export type Chain = {
  network: ChainNetwork;
  builder: TxBuilder;
  provider: Provider;
  /** The verifier's wallet pays fees, holds the minting key and signs. */
  wallet: MeshWallet;
  address: string;
  keyHash: string;
  treasury: string;
  /** Null while the transaction is not in a block. */
  findTx(hash: string): Promise<TxSighting | null>;
};

export async function createChain(o: {
  network: ChainNetwork;
  builderNetwork: ConstructorParameters<typeof TxBuilder>[0]["network"];
  provider: Provider;
  mnemonic: string;
  treasury?: string;
  findTx: Chain["findTx"];
}): Promise<Chain> {
  const wallet = new MeshWallet({ networkId: 0, key: { type: "mnemonic", words: o.mnemonic.trim().split(/\s+/) } });
  const address = await wallet.getChangeAddress();
  return {
    network: o.network,
    provider: o.provider,
    builder: new TxBuilder({ network: o.builderNetwork, provider: o.provider }),
    wallet,
    address,
    keyHash: deserializeAddress(address).pubKeyHash,
    treasury: o.treasury ?? address,
    findTx: o.findTx,
  };
}

/** Blockfrost and Yaci Store answer the same path with the same fields. */
export function finder(get: (path: string) => Promise<unknown>): Chain["findTx"] {
  return async (hash) => {
    try {
      const tx = (await get(`txs/${hash}`)) as { block_time?: number; valid_contract?: boolean; invalid?: boolean };
      if (!tx?.block_time) return null;
      return { at: new Date(tx.block_time * 1000).toISOString(), valid: tx.valid_contract !== false && tx.invalid !== true };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  };
}

export function isNotFound(error: unknown): boolean {
  const text = error instanceof Error ? error.message : typeof error === "string" ? error : JSON.stringify(error);
  return /\b404\b|not.?found/i.test(text ?? "");
}

let opened: Promise<Chain> | undefined;

export function chain(): Promise<Chain> {
  if (!features().chain) throw new Problem(503, "The Cardano connection is not set up on this site yet.");
  opened ??= open().catch((error) => {
    opened = undefined;
    throw error;
  });
  return opened;
}

async function open(): Promise<Chain> {
  const e = env();
  const shared = { mnemonic: e.VERIFIER_MNEMONIC!, treasury: e.TREASURY_ADDRESS };
  if (e.CARDANO_NETWORK === "devnet") {
    const provider = new YaciProvider(e.DEVNET_API_URL);
    const genesis = (await (await fetch(`${e.DEVNET_API_URL}/genesis`)).json()) as {
      system_start: number;
      slot_length: number;
      epoch_length: number;
    };
    return createChain({
      ...shared,
      network: "devnet",
      builderNetwork: customNetwork({
        systemStart: genesis.system_start * 1000,
        slotLengthMs: genesis.slot_length * 1000,
        epochLength: genesis.epoch_length,
      }),
      provider,
      findTx: finder((path) => provider.get(path)),
    });
  }
  if (!e.BLOCKFROST_PROJECT_ID!.startsWith(e.CARDANO_NETWORK)) {
    throw new Error(`BLOCKFROST_PROJECT_ID is not a ${e.CARDANO_NETWORK} project`);
  }
  const provider = new BlockfrostProvider(e.BLOCKFROST_PROJECT_ID!);
  return createChain({
    ...shared,
    network: e.CARDANO_NETWORK,
    builderNetwork: e.CARDANO_NETWORK,
    provider,
    findTx: finder((path) => provider.get(path)),
  });
}
