import { describe, expect, it } from "vitest";
import { certificateName } from "@/lib/cardano/certificate";
import { parseTreeCode } from "@/lib/code";
import { canonical, hashRecord, toRecord } from "@/lib/record";
import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

const planting = {
  id: "RR-7KX2QD", species: "na", quantity: 5, plantedOn: "2026-12-01", district: "Kandy", lat: 7.27, lng: 80.6012, photoHash: "ab".repeat(32),
} as const;

describe("planting record", () => {
  it("has one fixed text form", () => {
    expect(canonical(toRecord(planting))).toBe(
      `{"code":"RR-7KX2QD","district":"Kandy","latitude":"7.2700","longitude":"80.6012","photoSha256":"${"ab".repeat(32)}","plantedOn":"2026-12-01","quantity":"5","species":"na","version":"1"}`,
    );
  });

  it("keeps its hash, because issued certificates depend on it", () => {
    expect(hashRecord(toRecord(planting))).toMatchInlineSnapshot(`"1eda3ab801e3db0472949c23cd857f90da1a971a94044776c526ac3f299f8384"`);
  });

  it.each([
    { quantity: 6 }, { species: "neem" as const }, { lat: 7.2701 }, { photoHash: "cd".repeat(32) }, { plantedOn: "2026-12-02" }, { district: "Galle" as const },
  ])("changes when a fact changes: %o", (change) => {
    expect(hashRecord(toRecord({ ...planting, ...change }))).not.toBe(hashRecord(toRecord(planting)));
  });
});

it("names certificates exactly as the contract does", () => {
  // Same vector as certificate_name_matches_the_server in the Aiken library.
  const expected = bytesToHex(blake2b(hexToBytes("01".repeat(32) + "0102" + "02".repeat(32)), { dkLen: 32 }));
  expect(certificateName({ txHash: "01".repeat(32), outputIndex: 258 }, "02".repeat(32))).toBe(expected);
});

describe("tree codes", () => {
  it.each([
    ["RR-7KX2QD", "RR-7KX2QD"], [" rr7kx2qd ", "RR-7KX2QD"], ["https://ruk-rekha.vercel.app/trees/RR-7KX2QD?from=qr", "RR-7KX2QD"], ["rr-olil00", "RR-011100"],
  ])("reads %s", (input, code) => expect(parseTreeCode(input)).toBe(code));
  it.each(["", "hello", "RR-123", "RR-7KX2QU", "../../etc", "https://example.com/"])("refuses %s", (input) => expect(parseTreeCode(input)).toBeNull());
});
