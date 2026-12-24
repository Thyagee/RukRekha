import { route } from "@/lib/api";
import { signOut } from "@/lib/auth/session";

export const POST = route({ access: "public" }, () => signOut());
