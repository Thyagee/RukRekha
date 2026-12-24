/** Makes an existing account a reviewer: npm run admin:grant -- name@example.com [--remove] */
import { store } from "@/lib/store";
import { backend } from "@/lib/config";

const [email, flag] = process.argv.slice(2);
if (!email) throw new Error("Usage: npm run admin:grant -- name@example.com [--remove]");
if (backend() === "sample") throw new Error("No database is set. Add the settings to .env.local first.");
const admin = flag !== "--remove";
const db = await store();
await db.transaction(async (tx) => {
  const index = await tx.get("emails", email.trim().toLowerCase());
  const account = index && (await tx.get("accounts", index.accountId));
  if (!account) throw new Error(`No account uses ${email}. Create it on the site first.`);
  tx.set("accounts", { ...account, admin });
});
console.log(admin ? `${email} can now review plantings.` : `${email} is no longer a reviewer.`);
