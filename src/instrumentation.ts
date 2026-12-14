import type { Instrumentation } from "next";

/** Report server errors (RSC render, route handlers, server actions) — see src/server/monitoring.ts. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("./server/monitoring");
  await reportError(err, {
    source: "server",
    path: request.path,
    method: request.method,
    digest:
      typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined,
    extra: { routePath: context.routePath, routeType: context.routeType },
  });
};
