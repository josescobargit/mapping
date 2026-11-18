/* global console */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { stripVTControlCharacters } from 'node:util'
import { lab, runtime, repo, maintenance, scrub } from './common.mjs'

const out = repo + '/docs/app-mapeo-2/fase-1-1'
mkdirSync(out + '/evidencias', { recursive: true })
mkdirSync(out + '/logs', { recursive: true })
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const api = json(runtime + '/api-vitest.json'), browser = json(runtime + '/browser-results.json')
assert.equal(api.numFailedTests, 0); assert.equal(api.numPassedTests, 18)
assert.equal(browser.stats.unexpected, 0); assert.equal(browser.stats.expected, 3)
const status = spawnSync('python3', ['tools/commercial-lab/control.py', 'status'], { cwd: repo, encoding: 'utf8' })
assert.equal(status.status, 0, scrub(status.stderr))
const services = status.stdout.trim().split('\n').map(JSON.parse)
assert.equal(services.length, 5); assert.ok(services.every(s => s.Health === 'healthy'))
const database = JSON.parse(maintenance(`SELECT json_build_object(
 'version',version(), 'core_migrations',(SELECT count(*) FROM private.schema_migrations),
 'storage_migrations',(SELECT count(*) FROM private.m04_storage_migrations),
 'accounts',(SELECT count(*) FROM auth.users),
 'only_fictional_accounts',(SELECT bool_and(email LIKE '%@example.invalid') FROM auth.users),
 'pharmacies',(SELECT count(*) FROM public.commercial_pharmacies),
 'visits',(SELECT count(*) FROM public.commercial_visits),
 'ready_photos',(SELECT count(*) FROM public.commercial_photos WHERE state='ready'),
 'pending_photos',(SELECT count(*) FROM public.commercial_photos WHERE state='pending'),
 'private_bucket',(SELECT NOT public FROM storage.buckets WHERE id='mapeo-commercial'));`))
assert.equal(database.only_fictional_accounts, true); assert.equal(database.private_bucket, true)
const files = []
for (const name of readdirSync(runtime + '/evidence').filter(name => name.endsWith('.png'))) {
  const relative = 'evidencias/' + name
  copyFileSync(runtime + '/evidence/' + name, out + '/' + relative)
  files.push({ path: relative, sha256: sha(out + '/' + relative) })
}
for (const name of ['api-tests.log', 'browser-tests.log', 'unit-tests.log', 'lint.log', 'build-main.log', 'build-auth.log', 'build-preview.log', 'build-lab.log']) {
  const source = readFileSync(runtime + '/' + name, 'utf8')
  if (name === 'unit-tests.log') { assert.match(source, /261 passed/); assert.match(source, /16 passed/) }
  if (name === 'lint.log') assert.ok(!/\berror\b|\bwarning\b/i.test(source))
  if (name.startsWith('build-')) assert.match(source, /built in/)
  const safe = stripVTControlCharacters(scrub(source)).split('\n').map(line => line.trimEnd()).join('\n').trimEnd() + '\n'
  const relative = 'logs/' + name.replace(/\.log$/, '.txt')
  writeFileSync(out + '/' + relative, safe)
  files.push({ path: relative, sha256: sha(out + '/' + relative) })
}
const baseline = path => {
  const run = args => spawnSync('git', args, { cwd: path, encoding: 'utf8' }).stdout.trim()
  return { head: run(['rev-parse', 'HEAD']), status: run(['status', '--porcelain=v1']) }
}
const root = baseline('/Users/joseescobar/Documents/NEXXT')
const rc2 = baseline('/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-functional-rc2')
assert.equal(spawnSync('git', ['branch', '--show-current'], { cwd: repo, encoding: 'utf8' }).stdout.trim(), 'codex/app-mapeo-2-fase-1')
assert.equal(baseline(repo).head, 'c7787e0ec415e6d357f1d3a8d4936f53378b618e')
assert.equal(root.status, ''); assert.equal(rc2.status, '')
assert.equal(root.head, '44ea862cdca5f5dd78646b9a62933f55fd75c4ef')
assert.equal(rc2.head, '1e208e7e4fb5e273274bb129d126c92a5a95ce55')
const evidence = {
  phase: '1.1', collected_at: new Date().toISOString(), field_ready: false,
  branch: 'codex/app-mapeo-2-fase-1', worktree: repo, root, rc2,
  lab: { run_id: lab.run_id, project: lab.project, engine_id: lab.engine_id, origin: lab.origin, services, database,
    images: Object.fromEntries(Object.entries(json(runtime + '/compose.json').services).map(([name, service]) => [name, service.image])),
    backup: json(runtime + '/backup-result.json'), recovery: json(runtime + '/recovery-result.json') },
  checks: { unit: { files: 16, passed: 261 }, lint: { errors: 0, warnings: 0 },
    builds: ['production', 'supabase', 'commercial-preview', 'commercial-lab'],
    api: { passed: api.numPassedTests, failed: api.numFailedTests, cases: api.testResults.flatMap(file => file.assertionResults.map(test => ({ title: test.title, status: test.status, duration_ms: test.duration }))) },
    browser: { ...browser.stats, cases: browser.suites.flatMap(suite => suite.specs.map(spec => ({ title: spec.title, passed: spec.ok, duration_ms: spec.tests[0].results[0].duration }))) } },
  limitations: { physical_gps: 'pending', physical_camera: 'pending', browser_gps: 'emulated', image: 'synthetic PNG', physical_mobile_offline: 'pending', backup_restore_drill: 'pending' },
  entities: { api: json(runtime + '/api-evidence.json'), browser: json(runtime + '/browser-evidence.json') },
  files,
}
writeFileSync(out + '/VERIFICACION.json', JSON.stringify(evidence, null, 2) + '\n')
console.log(JSON.stringify({ evidence: out, api_passed: api.numPassedTests, browser_passed: browser.stats.expected, secrets_exported: false }))
