const CODE = /^RR-[0-9A-HJKMNP-TV-Z]{6}$/;

/** Accepts a bare code, a code without the dash, or a scanned RukRekha link. */
export function parseTreeCode(input: string): string | null {
  const tail = input.trim().split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() ?? "";
  const plain = tail.toUpperCase().replace(/[\s-]/g, "");
  if (!plain.startsWith("RR") || plain.length !== 8) return null;
  const code = `RR-${plain.slice(2).replace(/O/g, "0").replace(/[IL]/g, "1")}`;
  return CODE.test(code) ? code : null;
}
