/**
 * bin/postgres-source.mjs
 * Stores a complete Docs tree in PostgreSQL without persisting database credentials.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import pg from 'pg';
import { safePath } from './transfer.mjs';

const { Client } = pg;
const table = 'docs_tree_files';

// @terra-test-source docs.tooling.source.postgres-transaction
/**
 * Runs one serialised tree transaction and passes its current files to the caller.
 *
 * @param cfg Connected tree identity and database URL environment key.
 * @param action Operation receiving the current tree and replacement function.
 * @param opts Optional injected environment and PostgreSQL client for testing.
 *
 * @return The operation result after the transaction commits.
 */
export async function withPostgresTree(cfg, action, opts = {}) {
  const url = (opts.env ?? process.env)[cfg.urlEnv];
  if (!url) throw new Error(`Set ${cfg.urlEnv} before using the PostgreSQL Docs source.`);
  const client = new (opts.Client ?? Client)({ connectionString: url });
  try {
    try {
      await client.connect();
    } catch {
      throw new Error(`Could not connect to PostgreSQL using ${cfg.urlEnv}.`);
    }
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [cfg.tree]);
    await client.query(`CREATE TABLE IF NOT EXISTS ${table} (tree text NOT NULL, path text NOT NULL, content bytea NOT NULL, PRIMARY KEY (tree, path))`);
    const result = await client.query(`SELECT path, content FROM ${table} WHERE tree = $1 ORDER BY path`, [cfg.tree]);
    const remote = Object.create(null);
    for (const row of result.rows) {
      safePath(row.path);
      remote[row.path] = Buffer.from(row.content);
    }
    // hygiene-ignore single-use -- Capture the action result before committing; returning the action directly would bypass the COMMIT.
    const val = await action({
      remote,
      async replace(files) {
        await client.query(`DELETE FROM ${table} WHERE tree = $1`, [cfg.tree]);
        for (const path of Object.keys(files).sort()) {
          safePath(path);
          await client.query(`INSERT INTO ${table} (tree, path, content) VALUES ($1, $2, $3)`, [cfg.tree, path, Buffer.from(files[path])]);
        }
      },
    });
    await client.query('COMMIT');
    return val;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* connection may have failed */
    }
    throw err;
  } finally {
    try {
      await client.end();
    } catch {
      /* connection may not have opened */
    }
  }
}
