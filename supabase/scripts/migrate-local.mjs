/* global console, URL */
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { verifyLocal, sql, literal } from './local-db.mjs'

verifyLocal()
const path = new URL('../migrations/', import.meta.url)
const migrations = readdirSync(path).filter(name => /^\d{14}_.*\.sql$/.test(name)).sort()
for (const name of migrations) {
  const source = readFileSync(new URL(name, path), 'utf8')
  const checksum = createHash('sha256').update(source).digest('hex')
  const exists = sql("SELECT to_regclass('private.schema_migrations') IS NOT NULL;").trim() === 't'
  if (exists) {
    const recorded = sql(`SELECT checksum FROM private.schema_migrations WHERE version=${literal(name)};`).trim()
    if (recorded) {
      if (recorded !== checksum) throw new Error(`Migración aplicada alterada: ${name}`)
      console.log(`${name}: ya aplicada, checksum correcto`)
      continue
    }
  } else {
    if (sql("SELECT (SELECT count(*) FROM pg_tables WHERE schemaname='public')=0 AND (SELECT count(*) FROM auth.users)=0 AND to_regnamespace('private') IS NULL;").trim() !== 't') throw new Error('Primer M01 requiere instancia vacía; no borrar ni transformar datos existentes.')
  }
  if (!source.includes('BEGIN;') || !source.trim().endsWith('COMMIT;')) throw new Error('Se requiere migración transaccional revisada.')
  const transaction = source.replace(/COMMIT;\s*$/, `INSERT INTO private.schema_migrations(version,checksum) VALUES (${literal(name)},${literal(checksum)});\nCOMMIT;`)
  sql(transaction)
  console.log(`${name}: aplicada y registrada`)
}
