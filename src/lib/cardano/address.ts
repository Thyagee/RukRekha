import "server-only";
import { Address, RewardAddress } from "@meshsdk/core-cst";
import { Problem } from "../problem";

const TESTNET = 0;

function read(input: string, field: string): Address {
  try {
    // Browser wallets share addresses as hex, people paste bech32.
    const address = /^[0-9a-f]+$/i.test(input) ? Address.fromBytes(input as Parameters<typeof Address.fromBytes>[0]) : Address.fromString(input);
    if (address && Number(address.getNetworkId()) === TESTNET) return address;
  } catch {
    /* handled below */
  }
  throw new Problem(400, "Switch your wallet to a Cardano test network, then try again.", field);
}

/** Normalises a wallet's reward address (hex or bech32) to stake_test1... */
export function stakeAddress(input: string): string {
  const address = read(input, "stake");
  if (!address.asReward()) throw new Problem(400, "This wallet did not share a staking address.", "stake");
  return address.toBech32();
}

/**
 * Normalises a receiving address and checks that it belongs to the wallet that
 * signed: its staking part must be the proven staking key.
 */
export function receivingAddress(input: string, stake: string): string {
  const address = read(input, "address");
  const base = address.asBase();
  if (!base) throw new Problem(400, "Use a wallet address that has a staking part.", "address");
  const own = RewardAddress.fromCredentials(TESTNET, base.getStakeCredential()).toAddress().toBech32();
  if (own !== stake) throw new Problem(400, "That address belongs to another wallet.", "address");
  return address.toBech32();
}
