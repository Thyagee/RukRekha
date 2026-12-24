import { NextResponse } from "next/server";
import { failure } from "@/lib/api";
import { Problem } from "@/lib/problem";
import { saveReading } from "@/lib/services/sensors";

/** For devices, not browsers: the HMAC signature takes the place of a session. */
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 2000) throw new Problem(413, "The reading is too large.");
    const body = await req.text();
    const { id } = await saveReading(body, req.headers.get("x-signature"));
    return NextResponse.json({ id });
  } catch (error) {
    return failure(error);
  }
}
