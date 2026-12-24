import { applyParamsToScript, mConStr0, resolveScriptHash, type UTxO } from "@meshsdk/core";
import { guard, metadata, mint, output, spend, validity } from "@meshsdk/transaction";
import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex, concatBytes, hexToBytes } from "@noble/hashes/utils.js";
import blueprint from "../../../contracts/plutus.json";
import { hashRecord, type PlantingRecord } from "../record";
import { SPECIES, type SpeciesId } from "../species";
import type { Chain } from "./chain";

export type Seed = { txHash: string; outputIndex: number };

/** Mirrors certificate_name in contracts/lib/rukrekha/certificate.ak. */
export function certificateName(seed: Seed, recordHash: string): string {
  const index = Uint8Array.of(seed.outputIndex >> 8, seed.outputIndex & 0xff);
  return bytesToHex(blake2b(concatBytes(hexToBytes(seed.txHash), index, hexToBytes(recordHash)), { dkLen: 32 }));
}

export function certificatePolicy(verifierKeyHash: string) {
  const validator = blueprint.validators.find((v) => v.title === "tree_record.tree_record.mint");
  if (!validator) throw new Error("contracts/plutus.json does not hold tree_record");
  const code = applyParamsToScript(validator.compiledCode, [verifierKeyHash]);
  return { code, policyId: resolveScriptHash(code, "V3") };
}

/** Ledger metadata holds at most 64 bytes in one string. */
const text = (value: string) => {
  if (Buffer.byteLength(value) <= 64) return value;
  const chunks: string[] = [];
  let chunk = "";
  for (const char of value) {
    if (Buffer.byteLength(chunk + char) > 64) {
      chunks.push(chunk);
      chunk = "";
    }
    chunk += char;
  }
  return [...chunks, chunk];
};

/**
 * CIP-25 version 2 token metadata. It carries no names or contact details,
 * because nothing on a blockchain can be taken back.
 */
function certificateMetadata(policyId: string, assetName: string, record: PlantingRecord, recordHash: string, site: string) {
  return new Map<unknown, unknown>([
    [
      hexToBytes(policyId),
      new Map([
        [
          hexToBytes(assetName),
          {
            name: `RukRekha planting ${record.code}`,
            image: text(`${site}/api/trees/${record.code}/image`),
            mediaType: "image/svg+xml",
            species: SPECIES[record.species as SpeciesId].latin,
            trees: record.quantity,
            plantedOn: record.plantedOn,
            district: record.district,
            recordHash,
            record: text(`${site}/trees/${record.code}`),
          },
        ],
      ]),
    ],
    ["version", 2],
  ]);
}

const TTL_MS = 10 * 60_000;

/** Builds and signs the minting transaction. Nothing is sent here. */
export async function buildCertificate(chain: Chain, record: PlantingRecord, recipient: string, site: string) {
  const recordHash = hashRecord(record);
  const { code, policyId } = certificatePolicy(chain.keyHash);
  const seed = pickSeed(await chain.provider.fetchAddressUTxOs(chain.address));
  const assetName = certificateName(seed.input, recordHash);
  const expiresAt = new Date(Date.now() + TTL_MS);
  const built = await chain.builder.build(
    [
      spend.pubKey({ utxo: seed }),
      mint.plutus({
        script: { code, version: "V3" },
        redeemer: { data: mConStr0([mConStr0([seed.input.txHash, seed.input.outputIndex]), recordHash]) },
        assets: { [assetName]: 1n },
      }),
      output({ address: recipient, value: { lovelace: 2_000_000n, [policyId + assetName]: 1n }, label: "certificate" }),
      guard.pubKey({ keyHash: chain.keyHash }),
      metadata({
        metadataLabel: 721n,
        value: certificateMetadata(policyId, assetName, record, recordHash, site) as Parameters<typeof metadata>[0]["value"],
      }),
      validity({ until: expiresAt }),
    ],
    { payer: chain.wallet },
  );
  await built.sign({ partial: false });
  return { built, txHash: built.txHash, policyId, assetName, recordHash, expiresAt: expiresAt.toISOString() };
}

function pickSeed(utxos: UTxO[]): UTxO {
  const plain = utxos
    .filter((u) => u.output.amount.length === 1 && u.input.outputIndex < 65536)
    .sort((a, b) => Number(BigInt(b.output.amount[0].quantity) - BigInt(a.output.amount[0].quantity)));
  if (!plain.length) throw new Error("The verifier wallet has no plain ADA output to spend");
  return plain[0];
}
