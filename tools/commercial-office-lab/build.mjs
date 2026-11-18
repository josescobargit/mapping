/* global process, console */
import { spawnSync } from 'node:child_process'
import { lab, repo, safeError } from './common.mjs'
const result = spawnSync('npm', ['exec', '--', 'vite', 'build', '--mode', 'commercial-office-lab'], { cwd: repo, encoding: 'utf8',
  env: { ...process.env, VITE_SUPABASE_URL: lab.origin, VITE_SUPABASE_ANON_KEY: lab.secrets.anon_key, VITE_MAPEO_TRIAL_ORIGIN: lab.origin, VITE_MAPEO_COMMERCIAL_PHASE1: 'true', VITE_MAPEO_COMMERCIAL_PHASE2: 'true' } })
if (result.status !== 0) throw safeError(result.stderr)
console.log(result.stdout)
if (result.stderr) console.log(result.stderr)
