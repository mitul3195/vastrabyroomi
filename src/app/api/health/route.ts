import { NextResponse } from "next/server";
import { serverEnv } from "@/server/env";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";

/** Uptime-friendly health check: 200 when the data source answers, 503 otherwise. */
export async function GET() {
  const started = Date.now();
  let database = false;
  try {
    database = await getRepositories().ping();
  } catch {
    database = false;
  }
  return NextResponse.json(
    {
      status: database ? "ok" : "degraded",
      dataSource: serverEnv.DATA_SOURCE,
      database,
      latencyMs: Date.now() - started,
      time: new Date().toISOString(),
    },
    {
      status: database ? 200 : 503,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    },
  );
}
