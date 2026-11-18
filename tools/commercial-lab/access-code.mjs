/* global process, console */
import { writeFileSync, chmodSync } from 'node:fs'
import { freshCode, runtime } from './common.mjs'
const role = process.argv[2] ?? 'fieldA'
if (!['fieldA', 'fieldB', 'supervisor', 'admin'].includes(role)) throw Error('Perfil ficticio desconocido.')
const path = `${runtime}/access-${role}.txt`
writeFileSync(path, await freshCode(role) + '\n', { mode: 0o600 })
chmodSync(path, 0o600)
console.log(`Código temporal de un solo uso guardado localmente: ${path}`)
