import "server-only";
import { randomBytes, randomInt } from "node:crypto";

// No I, L, O or U, so a code read off a tag cannot be mistyped.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export const newId = () => randomBytes(16).toString("hex");

export function newTreeCode(): string {
  let code = "RR-";
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}
