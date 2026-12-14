/**
 * Idempotent Appwrite backend setup: database, tables, columns, indexes, the storage bucket
 * (APPWRITE_BUCKET_ID — one bucket for all files, see `storageBucket`), admins team
 * (and optionally a first admin user). Safe to re-run — existing resources are left in place and
 * permissions are re-applied; only missing columns/indexes are added.
 *
 *   npm run setup:appwrite
 *
 * Optional: set ADMIN_EMAIL + ADMIN_PASSWORD (+ ADMIN_NAME) in .env.local to create the first admin
 * user and add them to the admins team. Remove the password from the file afterwards.
 */
import { ID, TablesDBIndexType, OrderBy, Query } from "node-appwrite";
import {
  storageBucket,
  tableDefs,
  type ColumnDef,
  type IndexDef,
} from "../src/server/appwrite/schema";
import { exists, is409, scriptClient, wait } from "./_appwrite";

const { env, tables, storage, teams, users } = scriptClient();
const databaseId = env.APPWRITE_DATABASE_ID;
const teamId = env.APPWRITE_ADMIN_TEAM_ID;
/** Appwrite lists return 25 items by default; products has more columns than that. */
const ALL = [Query.limit(500)];

async function ensureDatabase() {
  if (await exists(() => tables.get({ databaseId })))
    return console.log(`✓ database ${databaseId}`);
  await tables.create({ databaseId, name: "Vastra By RooMi" });
  console.log(`+ database ${databaseId}`);
}

async function ensureTeam() {
  if (await exists(() => teams.get({ teamId }))) return console.log(`✓ team ${teamId}`);
  await teams.create({ teamId, name: "Admins" });
  console.log(`+ team ${teamId}`);
}

async function createColumn(tableId: string, c: ColumnDef) {
  const base = { databaseId, tableId, key: c.key, required: c.required ?? false };
  switch (c.type) {
    case "varchar":
      return tables.createVarcharColumn({
        ...base,
        size: c.size,
        xdefault: c.default ?? null,
        array: c.array ?? false,
      });
    case "text":
      return tables.createTextColumn({ ...base, xdefault: c.default ?? null });
    case "mediumtext":
      return tables.createMediumtextColumn({ ...base, xdefault: c.default ?? null });
    case "integer":
      return tables.createIntegerColumn({
        ...base,
        min: c.min ?? null,
        max: c.max ?? null,
        xdefault: c.default ?? null,
      });
    case "boolean":
      return tables.createBooleanColumn({ ...base, xdefault: c.default ?? null });
    case "datetime":
      return tables.createDatetimeColumn({ ...base });
    case "enum":
      return tables.createEnumColumn({
        ...base,
        elements: [...c.elements],
        xdefault: c.default ?? null,
        array: c.array ?? false,
      });
  }
}

const INDEX_TYPE: Record<IndexDef["type"], TablesDBIndexType> = {
  key: TablesDBIndexType.Key,
  unique: TablesDBIndexType.Unique,
  fulltext: TablesDBIndexType.Fulltext,
};

async function waitFor(kind: "columns" | "indexes", tableId: string) {
  for (let i = 0; i < 60; i++) {
    const res =
      kind === "columns"
        ? await tables.listColumns({ databaseId, tableId, queries: ALL })
        : await tables.listIndexes({ databaseId, tableId, queries: ALL });
    const items =
      kind === "columns"
        ? (res as { columns: { status: string; key: string }[] }).columns
        : (res as { indexes: { status: string; key: string }[] }).indexes;
    const failed = items.filter((x) => x.status === "failed" || x.status === "stuck");
    if (failed.length)
      throw new Error(`${tableId}: ${kind} failed: ${failed.map((f) => f.key).join(", ")}`);
    if (items.every((x) => x.status === "available")) return;
    await wait(1000);
  }
  throw new Error(`${tableId}: timed out waiting for ${kind}`);
}

async function ensureTables() {
  for (const t of tableDefs) {
    const permissions = t.permissions(teamId);
    if (await exists(() => tables.getTable({ databaseId, tableId: t.id }))) {
      await tables.updateTable({
        databaseId,
        tableId: t.id,
        name: t.name,
        permissions,
        rowSecurity: t.rowSecurity,
      });
      console.log(`✓ table ${t.id} (permissions refreshed)`);
    } else {
      await tables.createTable({
        databaseId,
        tableId: t.id,
        name: t.name,
        permissions,
        rowSecurity: t.rowSecurity,
      });
      console.log(`+ table ${t.id}`);
    }

    const { columns } = (await tables.listColumns({ databaseId, tableId: t.id, queries: ALL })) as {
      columns: { key: string }[];
    };
    const have = new Set(columns.map((c) => c.key));
    for (const c of t.columns.filter((c) => !have.has(c.key))) {
      await createColumn(t.id, c);
      console.log(`  + column ${c.key} (${c.type})`);
    }
    await waitFor("columns", t.id);

    const { indexes } = (await tables.listIndexes({ databaseId, tableId: t.id, queries: ALL })) as {
      indexes: { key: string }[];
    };
    const haveIdx = new Set(indexes.map((i) => i.key));
    for (const idx of t.indexes.filter((i) => !haveIdx.has(i.key))) {
      await tables.createIndex({
        databaseId,
        tableId: t.id,
        key: idx.key,
        type: INDEX_TYPE[idx.type],
        columns: idx.columns,
        orders: idx.orders?.map((o) => (o === "asc" ? OrderBy.Asc : OrderBy.Desc)),
      });
      console.log(`  + index ${idx.key}`);
    }
    await waitFor("indexes", t.id);
  }
}

async function ensureBucket() {
  const bucketId = env.APPWRITE_BUCKET_ID;
  const config = {
    bucketId,
    name: storageBucket.name,
    permissions: storageBucket.permissions(teamId),
    fileSecurity: storageBucket.fileSecurity,
    maximumFileSize: storageBucket.maximumFileSize,
    allowedFileExtensions: storageBucket.allowedFileExtensions,
    encryption: true,
    antivirus: true,
  };
  if (await exists(() => storage.getBucket({ bucketId }))) {
    await storage.updateBucket(config);
    console.log(`✓ bucket ${bucketId} (settings refreshed)`);
  } else {
    await storage.createBucket(config);
    console.log(`+ bucket ${bucketId}`);
  }
}

async function ensureAdminUser() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log(
      "\nℹ No ADMIN_EMAIL/ADMIN_PASSWORD set — create an admin user in the Appwrite console and add them to the team.",
    );
    return;
  }
  let userId: string;
  try {
    const user = await users.create({
      userId: ID.unique(),
      email,
      password,
      name: process.env.ADMIN_NAME ?? "Admin",
    });
    userId = user.$id;
    console.log(`+ admin user ${email}`);
  } catch (e) {
    if (!is409(e)) throw e;
    const found = await users.list({ search: email });
    const u = found.users.find((x) => x.email === email);
    if (!u) throw e;
    userId = u.$id;
    console.log(`✓ admin user ${email} exists`);
  }
  try {
    await teams.createMembership({ teamId, roles: ["owner"], userId });
    console.log(`+ ${email} added to team ${teamId}`);
  } catch (e) {
    if (!is409(e)) throw e;
    console.log(`✓ ${email} already in team ${teamId}`);
  }
  console.log("⚠ Remove ADMIN_PASSWORD from .env.local now.");
}

async function main() {
  console.log(
    `Setting up Appwrite project ${env.APPWRITE_PROJECT_ID} at ${env.APPWRITE_ENDPOINT}\n`,
  );
  await ensureDatabase();
  await ensureTeam();
  await ensureTables();
  await ensureBucket();
  await ensureAdminUser();
  console.log(
    "\nDone. Next: `npm run seed` to load sample products, then set DATA_SOURCE=appwrite.",
  );
}

main().catch((err) => {
  console.error("\nSetup failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
