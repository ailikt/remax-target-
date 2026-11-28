import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key");
  const tvOk = !!process.env.TV_ACCESS_KEY && key === process.env.TV_ACCESS_KEY;
  if (!tvOk && !(await getSessionUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ version: await getStore().version() }, { headers: { "Cache-Control": "no-store" } });
}
