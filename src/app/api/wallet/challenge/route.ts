import { route } from "@/lib/api";
import { currentAccount } from "@/lib/auth/session";
import { limit } from "@/lib/limits";
import { Problem } from "@/lib/problem";
import { challengeSchema } from "@/lib/schemas";
import { createChallenge } from "@/lib/services/wallets";

export const POST = route({ access: "public", schema: challengeSchema }, async ({ input, ip }) => {
  await limit("challenge", ip, 30, 15);
  if (input.purpose === "signin") return createChallenge(input);
  const account = await currentAccount();
  if (!account) throw new Problem(401, "Sign in to continue.");
  return createChallenge({ ...input, accountId: account.id });
});
