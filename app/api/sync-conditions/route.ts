import { NextResponse } from "next/server";
import { syncSurfConditions } from "@/lib/services/sync-surf-conditions";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("x-cron-secret");

  if (!secret || provided !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await syncSurfConditions();
  return NextResponse.json(result, { status: result.status === "success" ? 200 : 500 });
}
