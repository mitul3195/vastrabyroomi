import "server-only";
import { Account, Client, Storage, TablesDB, Teams, Users } from "node-appwrite";
import { serverEnv } from "../env";

/**
 * Admin (API-key) client. Bypasses Appwrite permissions, so EVERY caller must enforce its own
 * authorization rules. Never construct this in code reachable from the browser.
 */
export function createAdminClient() {
  const { APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_API_KEY } = serverEnv;
  if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID || !APPWRITE_API_KEY) {
    throw new Error("Appwrite is not configured (APPWRITE_ENDPOINT / PROJECT_ID / API_KEY).");
  }
  const client = new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT_ID)
    .setKey(APPWRITE_API_KEY);
  return {
    client,
    tables: new TablesDB(client),
    storage: new Storage(client),
    teams: new Teams(client),
    users: new Users(client),
    databaseId: serverEnv.APPWRITE_DATABASE_ID,
    adminTeamId: serverEnv.APPWRITE_ADMIN_TEAM_ID,
    bucketId: serverEnv.APPWRITE_BUCKET_ID,
    files: {
      endpoint: APPWRITE_ENDPOINT,
      projectId: APPWRITE_PROJECT_ID,
      bucketId: serverEnv.APPWRITE_BUCKET_ID,
    },
  };
}

export type AdminClient = ReturnType<typeof createAdminClient>;

/** Client acting AS a signed-in user (no API key) — used to validate admin sessions. */
export function createSessionClient(sessionSecret: string) {
  const { APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID } = serverEnv;
  if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID) throw new Error("Appwrite is not configured.");
  const client = new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT_ID)
    .setSession(sessionSecret);
  return { account: new Account(client) };
}
