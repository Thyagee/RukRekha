import { route } from "@/lib/api";
import { signedSchema } from "@/lib/schemas";
import { linkWallet, unlinkWallet } from "@/lib/services/wallets";

export const POST = route({ access: "account", schema: signedSchema }, ({ account, input }) => linkWallet(account, input));
export const DELETE = route({ access: "account" }, ({ account }) => unlinkWallet(account));
