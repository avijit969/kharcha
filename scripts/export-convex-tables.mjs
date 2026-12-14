import { SQL } from "bun";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) {
  console.error("Set the server-only SUPABASE_DB_URL to export the database tables.");
  process.exit(1);
}

let connectionUrl;
try {
  connectionUrl = new URL(connectionString);
} catch {
  console.error("SUPABASE_DB_URL must be a PostgreSQL connection URL.");
  process.exit(1);
}
if (!['postgres:', 'postgresql:'].includes(connectionUrl.protocol)) {
  console.error("SUPABASE_DB_URL must be a PostgreSQL connection URL.");
  process.exit(1);
}
if (!['require', 'verify-ca', 'verify-full'].includes(connectionUrl.searchParams.get('sslmode'))) {
  connectionUrl.searchParams.set('sslmode', 'verify-full');
}

const sql = new SQL({ url: connectionUrl.toString(), max: 1, prepare: false });
// The Supabase tables, by their Postgres names. The Convex schema renamed
// them (khata → khatas, kharcha → kharchas, …), so they are listed here
// rather than read from convex/schema.ts. Each row keeps its uuid, which an
// import maps onto the new documents' `legacyId`.
const tables = [
  'users',
  'khata',
  'members',
  'kharcha',
  'splits',
  'settlements',
  'invites',
  'notifications',
  'logged_in_devices',
];
let stage = 'opening the read-only snapshot';

try {
  const counts = await sql.begin(async (transaction) => {
    await transaction`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`;
    await transaction`SET LOCAL row_security = off`;
    const snapshot = await mkdtemp(join(tmpdir(), 'kharcha-convex-'));
    const countByTable = {};

    for (const table of tables) {
      stage = `exporting ${table}`;
      const rows = await transaction`
        SELECT to_jsonb(source)::text AS document
        FROM public.${transaction(table)} AS source
        ORDER BY source.id
      `;

      const destination = join(snapshot, table);
      await mkdir(destination);
      const documents = rows.map(({ document }) => document + '\n').join('');
      await writeFile(join(destination, 'documents.jsonl'), documents, { mode: 0o600 });
      countByTable[table] = rows.length;
    }

    return { snapshot, countByTable };
  });

  await writeFile(join(counts.snapshot, 'counts.json'), JSON.stringify(counts.countByTable, null, 2) + '\n', { mode: 0o600 });
  console.log(JSON.stringify(counts, null, 2));
} catch {
  console.error(`Table export failed while ${stage}. Verify the connection and the database account's read access.`);
  process.exitCode = 1;
} finally {
  await sql.close();
}
