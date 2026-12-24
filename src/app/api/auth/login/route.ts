import { route } from "@/lib/api";
import { signIn } from "@/lib/auth/session";
import { limit } from "@/lib/limits";
import { loginSchema } from "@/lib/schemas";
import { checkLogin } from "@/lib/services/accounts";

export const POST = route({ access: "public", schema: loginSchema }, async ({ input, ip }) => {
  await limit("login-ip", ip, 30, 15);
  await limit("login-email", input.email, 10, 15);
  await signIn(await checkLogin(input.email, input.password));
});
