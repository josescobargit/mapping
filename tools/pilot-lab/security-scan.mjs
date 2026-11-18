import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { credentials } from './vault.mjs'

const repo = new URL('../../', import.meta.url)
const runtime = '/Users/joseescobar/Documents/NEXXT/.local/l3-20261109'
const states = ['source', 'restore'].map(name => JSON.parse(readFileSync(`${runtime}/${name}/lab.json`, 'utf8')))
const sensitive = states.flatMap(s => Object.entries(s.secrets).filter(([key]) => key !== 'anon_key').map(([, value]) => value))
for (const account of Object.values(credentials())) sensitive.push(account.password)
assert.ok(sensitive.every(value => typeof value === 'string' && value.length >= 12))
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: repo }).toString().split('\0').filter(Boolean)
const failures = []
function scan(path, label) {
 const data = readFileSync(path)
 if (sensitive.some(value => data.includes(Buffer.from(value)))) failures.push(label)
}
for (const file of files) scan(new URL(file, repo), file)
let bundleFiles = 0
function walk(path) {
 for (const entry of readdirSync(path, { withFileTypes: true })) {
  const file = join(path, entry.name)
  if (entry.isDirectory()) walk(file)
  else { scan(file, file.replace(repo.pathname, '')); bundleFiles++ }
 }
}
for (const dir of ['dist-pilot-lab', 'dist-pilot-restore']) walk(new URL(dir, repo).pathname)
const result = { at: new Date().toISOString(), source_files_scanned: files.length, bundle_files_scanned: bundleFiles,
 privileged_keys_and_current_fixture_password_matches: failures.length, matched_paths: failures,
 plaintext_credentials_exported: false, scope: 'Known Phase 3 privileged values and current encrypted-vault fixture passwords; not a full penetration test' }
writeFileSync(runtime + '/security-scan.json', JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify(result)); assert.equal(failures.length, 0)
