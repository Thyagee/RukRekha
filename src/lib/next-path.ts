/** Only a path on this site is followed after sign-in. */
export const nextPath = (raw: unknown) => (typeof raw === "string" && /^\/[a-z0-9]/i.test(raw) && !raw.includes("\\") ? raw : "/dashboard");
