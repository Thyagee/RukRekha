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
  /** How long a minting transaction stays valid. */
  mintTtlMs: number;
  /** Null while the transaction is not in a block. */
  findTx(hash: string): Promise<TxSighting | null>;
  /** Copies of a token in existence, and a transaction's metadata entries. */
  supplyOf(unit: string): Promise<string | null>;
  metadataOf(hash: string): Promise<{ label: string; json_metadata: unknown }[]>;
};

type Lookups = Pick<Chain, "findTx" | "supplyOf" | "metadataOf">;

export async function createChain(o: {
  network: ChainNetwork;
  builderNetwork: ConstructorParameters<typeof TxBuilder>[0]["network"];
  provider: Provider;
  mnemonic: string;
  treasury?: string;
  lookups: Lookups;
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
    // Scripts may only name times the node can foresee: 5 minutes on the
    // devnet's short epochs, more than a day on the public test networks.
    mintTtlMs: o.network === "devnet" ? 4 * 60_000 : 10 * 60_000,
    ...o.lookups,
  };
}

type Get = (path: string) => Promise<unknown>;

/** Blockfrost and Yaci Store share most paths; the differences live here. */
function lookups(get: Get, supply: (unit: string) => Promise<unknown>): Lookups {
  const orNull = async <T>(ask: () => Promise<T>) => {
    try {
      return await ask();
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  };
  return {
    findTx: (hash) =>
      orNull(async () => {
        const tx = (await get(`txs/${hash}`)) as { block_time?: number; block_height?: number; valid_contract?: boolean; invalid?: boolean };
        if (!tx?.block_height) return null;
        // Blockfrost gives the time with the transaction; Yaci Store only the height.
        const time = tx.block_time ?? ((await get(`blocks/${tx.block_height}`)) as { time: number }).time;
        return { at: new Date(time * 1000).toISOString(), valid: tx.valid_contract !== false && tx.invalid !== true };
      }),
    supplyOf: (unit) =>
      orNull(async () => {
        const n = await supply(unit);
        return n === undefined || n === null ? null : String(n);
      }),
    metadataOf: async (hash) => ((await orNull(() => get(`txs/${hash}/metadata`))) ?? []) as { label: string; json_metadata: unknown }[],
  };
}

function isNotFound(error: unknown): boolean {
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
      lookups: lookups(
        (path) => provider.get(path),
        async (unit) => ((await provider.get(`assets/${unit}/supply`)) as { supply?: number }).supply,
      ),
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
    lookups: lookups(
      (path) => provider.get(path),
      async (unit) => ((await provider.get(`assets/${unit}`)) as { quantity?: string }).quantity,
    ),
  });
}
