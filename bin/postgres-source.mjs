/** PostgreSQL storage for a complete Docs tree. Credentials stay in an environment variable. */

import pg from 'pg';
import { safePath } from './transfer.mjs';

const { Client } = pg;
const table = 'docs_tree_files';

/** Run one serialised tree transaction and pass its current files to the caller. */
// @terra-test-source docs.tooling.source.postgres-transaction
export async function withPostgresTree(config, action, options = {}) {
  const url = (options.env ?? process.env)[config.urlEnv];
  if (!url) throw new Error(`Set ${config.urlEnv} before using the PostgreSQL Docs source.`);
  const client = new (options.Client ?? Client)({ connectionString: url });
  try {
    try {
      await client.connect();
    } catch {
      throw new Error(`Could not connect to PostgreSQL using ${config.urlEnv}.`);
    }
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [config.tree]);
    await client.query(`CREATE TABLE IF NOT EXISTS ${table} (tree text NOT NULL, path text NOT NULL, content bytea NOT NULL, PRIMARY KEY (tree, path))`);
    const result = await client.query(`SELECT path, content FROM ${table} WHERE tree = $1 ORDER BY path`, [config.tree]);
    const remote = Object.create(null);
    for (const row of result.rows) {
      safePath(row.path);
      remote[row.path] = Buffer.from(row.content);
    }
    const replace = async (files) => {
      await client.query(`DELETE FROM ${table} WHERE tree = $1`, [config.tree]);
      for (const path of Object.keys(files).sort()) {
        safePath(path);
        await client.query(`INSERT INTO ${table} (tree, path, content) VALUES ($1, $2, $3)`, [config.tree, path, Buffer.from(files[path])]);
      }
    };
    const value = await action({ remote, replace });
    await client.query('COMMIT');
    return value;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* connection may have failed */
    }
    throw error;
  } finally {
    try {
      await client.end();
    } catch {
      /* connection may not have opened */
    }
  }
}
