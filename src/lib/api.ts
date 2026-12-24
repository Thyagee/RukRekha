import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { currentAccount } from "./auth/session";
import { features } from "./config";
import { Problem } from "./problem";
import type { Account } from "./types";

type Access = "public" | "account" | "admin";
type Input<S> = S extends z.ZodType ? z.output<S> : undefined;
type Args<P, A, S> = {
  req: NextRequest;
  params: P;
  account: A extends "public" ? null : Account;
  input: Input<S>;
  ip: string;
};

/** Vercel sets x-real-ip itself; a visitor cannot forge it there. */
const ipOf = (req: NextRequest) => req.headers.get("x-real-ip") ?? "local";

export function failure(error: unknown): NextResponse {
  if (error instanceof Problem) {
    return NextResponse.json({ error: error.message, field: error.field }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something failed on our side. Try again in a minute." }, { status: 500 });
}

/**
 * Wraps every state-changing endpoint: same-origin check, sign-in check, input
 * check, then one place that turns errors into answers.
 */
export function route<P = object, A extends Access = "public", S extends z.ZodType | undefined = undefined>(
  options: { access: A; schema?: S },
  handler: (args: Args<P, A, S>) => Promise<unknown>,
) {
  return async (req: NextRequest, ctx: { params: Promise<P> }) => {
    try {
      if (!features().accounts) {
        throw new Problem(503, "This site is showing sample data, so accounts and changes are switched off.");
      }
      const origin = req.headers.get("origin");
      if (req.method !== "GET" && (!origin || !URL.canParse(origin) || new URL(origin).host !== req.headers.get("host"))) {
        throw new Problem(403, "This request came from another site.");
      }
      const account = options.access === "public" ? null : await currentAccount();
      if (options.access !== "public" && !account) throw new Problem(401, "Sign in to continue.");
      if (options.access === "admin" && !account?.admin) throw new Problem(403, "Only reviewers can do this.");
      let input: unknown;
      if (options.schema) {
        const parsed = options.schema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
          const [issue] = parsed.error.issues;
          throw new Problem(400, issue.message, issue.path.join(".") || undefined);
        }
        input = parsed.data;
      }
      const result = await handler({ req, params: await ctx.params, account, input, ip: ipOf(req) } as Args<P, A, S>);
      return NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return failure(error);
    }
  };
}
