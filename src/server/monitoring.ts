/**
 * Minimal, dependency-free error reporting. When SENTRY_DSN is set, errors are sent to Sentry's
 * envelope endpoint; otherwise they are only logged. (For performance tracing and source maps,
 * swap in @sentry/nextjs later — this keeps the client bundle untouched.)
 *
 * No `server-only` import: instrumentation.ts loads this in the Node runtime.
 */
type Context = {
  source: "server" | "client";
  path?: string;
  method?: string;
  digest?: string;
  extra?: Record<string, unknown>;
};

function parseDsn(dsn: string) {
  const m = /^https:\/\/([^@]+)@([^/]+)\/(\d+)$/.exec(dsn.trim());
  return m ? { key: m[1]!, host: m[2]!, projectId: m[3]! } : null;
}

export async function reportError(error: unknown, ctx: Context): Promise<void> {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error(
    `[${ctx.source} error]`,
    ctx.path ?? "",
    err.message,
    ctx.digest ? `(digest ${ctx.digest})` : "",
  );
  const dsn = process.env.SENTRY_DSN ? parseDsn(process.env.SENTRY_DSN) : null;
  if (!dsn) return;

  const eventId = crypto.randomUUID().replace(/-/g, "");
  const event = {
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: "javascript",
    level: "error",
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    tags: { source: ctx.source },
    request: ctx.path ? { url: ctx.path, method: ctx.method } : undefined,
    extra: { digest: ctx.digest, stack: err.stack?.slice(0, 4000), ...ctx.extra },
    exception: {
      values: [
        {
          type: err.name,
          value: err.message.slice(0, 1000),
        },
      ],
    },
  };
  const body = [
    JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }),
    JSON.stringify({ type: "event" }),
    JSON.stringify(event),
  ].join("\n");
  try {
    await fetch(`https://${dsn.host}/api/${dsn.projectId}/envelope/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=vastra-by-roomi/1.0`,
      },
      body,
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // never let error reporting break a request
  }
}
