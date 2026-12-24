import { route } from "@/lib/api";
import { signIn } from "@/lib/auth/session";
import { limit } from "@/lib/limits";
import { signedSchema } from "@/lib/schemas";
import { accountForWallet } from "@/lib/services/wallets";

export const POST = route({ access: "public", schema: signedSchema }, async ({ input, ip }) => {
  await limit("login-ip", ip, 30, 15);
  await signIn(await accountForWallet(input));
});
