import "server-only";
import { serverEnv } from "../env";
import { createAppwriteRepositories } from "./appwrite";
import { createMemoryRepositories } from "./memory";
import type { Repositories } from "./types";

let instance: Repositories | undefined;
let warned = false;

/** The repositories for the configured DATA_SOURCE (singleton per server process). */
export function getRepositories(): Repositories {
  if (instance) return instance;
  if (serverEnv.DATA_SOURCE === "appwrite") {
    instance = createAppwriteRepositories();
  } else {
    if (
      serverEnv.NODE_ENV === "production" &&
      !warned &&
      process.env.NEXT_PHASE !== "phase-production-build"
    ) {
      warned = true;
      console.warn(
        "[data] DATA_SOURCE=memory in production: orders and inquiries are NOT persisted. Set DATA_SOURCE=appwrite.",
      );
    }
    instance = createMemoryRepositories();
  }
  return instance;
}

export * from "./types";
