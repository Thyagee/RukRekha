import { route } from "@/lib/api";
import { signIn } from "@/lib/auth/session";
import { limit } from "@/lib/limits";
import { signupSchema } from "@/lib/schemas";
import { createAccount } from "@/lib/services/accounts";

export const POST = route({ access: "public", schema: signupSchema }, async ({ input, ip }) => {
  await limit("signup", ip, 5, 60);
  await signIn(await createAccount(input));
});
