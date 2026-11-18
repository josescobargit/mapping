/* global process, console, Buffer */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { lab, runtime, maintenance, login, privateJson, fixtures } from './common.mjs'
const phase = process.argv[2]
assert.ok(['before', 'after'].includes(phase))
const snapshot = JSON.parse(maintenance(`SELECT json_build_object(
 'visits',(SELECT json_agg(id ORDER BY id) FROM public.commercial_visits),
 'photos',(SELECT json_agg(id ORDER BY id) FROM public.commercial_photos),
 'pharmacies',(SELECT json_agg(json_build_object('id',id,'lat',latitude,'lon',longitude) ORDER BY id) FROM public.commercial_pharmacies),
 'migrations',(SELECT json_object_agg(version,checksum) FROM private.schema_migrations),
 'storage_migrations',(SELECT json_object_agg(version,checksum) FROM private.m04_storage_migrations));`))
const image = JSON.parse(readFileSync(runtime + '/api-evidence.json', 'utf8')).ids.photo_path
const supervisor = await login('supervisor')
const download = await supervisor.storage.from('mapeo-commercial').download(image)
assert.equal(download.error, null)
const photo_hash = createHash('sha256').update(Buffer.from(await download.data.arrayBuffer())).digest('hex')
const test_hash = createHash('sha256').update(readFileSync(runtime + '/evidence-test.png')).digest('hex')
assert.equal(photo_hash, test_hash)
const seed = snapshot.pharmacies.find(p => p.id === fixtures().seed_pharmacy.id)
assert.equal(seed.lat, -0.18); assert.equal(seed.lon, -78.48)
if (phase === 'before') {
  privateJson(runtime + '/before-restart.json', { run_id: lab.run_id, snapshot, photo_hash, at: new Date().toISOString() })
  console.log('Instantánea previa y descarga privada verificadas.')
} else {
  const before = JSON.parse(readFileSync(runtime + '/before-restart.json', 'utf8'))
  assert.equal(before.run_id, lab.run_id)
  assert.deepEqual(snapshot, before.snapshot); assert.equal(photo_hash, before.photo_hash)
  privateJson(runtime + '/recovery-result.json', { run_id: lab.run_id, before: before.at, after: new Date().toISOString(),
    vm_restart: 'passed', database_and_object_persistence: 'passed', photo_sha256: photo_hash,
    visit_count_preserved: snapshot.visits.length, photo_count_preserved: snapshot.photos.length,
    migrations_unchanged: true, pharmacy_locations_unchanged: true, backup_restore_drill: 'pending' })
  console.log('Recuperación tras reinicio: mismos registros, ubicaciones, migraciones y bytes de foto privada.')
}
