import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { reportError } from "@/server/monitoring";
import { rateLimitByIp } from "@/server/security/rate-limit";

const schema = z.object({
  message: z.string().max(1000),
  digest: z.string().max(100).optional(),
  path: z.string().max(300).optional(),
});

/** Browser error beacon from error boundaries (rate-limited, no personal data). */
export async function POST(req: NextRequest) {
  const limit = await rateLimitByIp("cartQuote");
  if (!limit.ok) return new NextResponse(null, { status: 204 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (parsed.success) {
    const e = new Error(parsed.data.message);
    e.name = "ClientError";
    await reportError(e, { source: "client", path: parsed.data.path, digest: parsed.data.digest });
  }
  return new NextResponse(null, { status: 204 });
}
