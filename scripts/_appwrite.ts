/** Shared helpers for CLI scripts (setup / seed). Reads env directly — no `server-only`. */
import { AppwriteException, Client, Storage, TablesDB, Teams, Users } from "node-appwrite";
import { z } from "zod";

const envSchema = z.object({
  APPWRITE_ENDPOINT: z.url(),
  APPWRITE_PROJECT_ID: z.string().min(1),
  APPWRITE_API_KEY: z.string().min(1),
  APPWRITE_DATABASE_ID: z.string().min(1).default("vastra"),
  APPWRITE_ADMIN_TEAM_ID: z.string().min(1).default("admins"),
  APPWRITE_BUCKET_ID: z.string().min(1).default("files"),
});

export function scriptClient() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error(
      "Missing Appwrite env vars (did you create .env.local?):\n" + z.prettifyError(parsed.error),
    );
    process.exit(1);
  }
  const env = parsed.data;
  const client = new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT_ID)
    .setKey(env.APPWRITE_API_KEY);
  return {
    env,
    tables: new TablesDB(client),
    storage: new Storage(client),
    teams: new Teams(client),
    users: new Users(client),
  };
}

export const is404 = (e: unknown) => e instanceof AppwriteException && e.code === 404;
export const is409 = (e: unknown) => e instanceof AppwriteException && e.code === 409;

export async function exists(fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return true;
  } catch (e) {
    if (is404(e)) return false;
    throw e;
  }
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
