import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import type { Planting } from "./types";

/**
 * The exact facts a certificate stands for. This file runs on the server when a
 * certificate is issued and in the visitor's browser when one is checked.
 * Changing anything here breaks every certificate already issued: add a new
 * version instead.
 */
export type PlantingRecord = {
  version: "1";
  code: string;
  species: string;
  quantity: string;
  plantedOn: string;
  district: string;
  latitude: string;
  longitude: string;
  photoSha256: string;
};

export function toRecord(
  p: Pick<Planting, "id" | "species" | "quantity" | "plantedOn" | "district" | "lat" | "lng" | "photoHash">,
): PlantingRecord {
  return {
    version: "1",
    code: p.id,
    species: p.species,
    quantity: String(p.quantity),
    plantedOn: p.plantedOn,
    district: p.district,
    latitude: p.lat.toFixed(4),
    longitude: p.lng.toFixed(4),
    photoSha256: p.photoHash ?? "",
  };
}

/** Keys in alphabetical order, no spaces. Every value is a string. */
export function canonical(record: PlantingRecord): string {
  const keys = Object.keys(record).sort() as (keyof PlantingRecord)[];
  return JSON.stringify(Object.fromEntries(keys.map((k) => [k, record[k]])));
}

export function hashRecord(record: PlantingRecord): string {
  return bytesToHex(blake2b(utf8ToBytes(canonical(record)), { dkLen: 32 }));
}
