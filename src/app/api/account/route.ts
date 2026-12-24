import { route } from "@/lib/api";
import { signIn, signOut } from "@/lib/auth/session";
import { limit } from "@/lib/limits";
import { accountSchema, deleteAccountSchema } from "@/lib/schemas";
import { deleteAccount, updateAccount } from "@/lib/services/accounts";

export const PATCH = route({ access: "account", schema: accountSchema }, async ({ account, input }) => {
  if (input.newPassword) await limit("password", account.id, 10, 15);
  // A new password signs every other device out and keeps this one in.
  await signIn(await updateAccount(account, input));
});

export const DELETE = route({ access: "account", schema: deleteAccountSchema }, async ({ account, input }) => {
  await limit("password", account.id, 10, 15);
  await deleteAccount(account, input.password);
  await signOut();
});
