import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { lab, repo, runtime, target, safeError } from './common.mjs'
const result = spawnSync('npm', ['exec', '--', 'vite', 'build', '--mode', 'pilot-lab', '--outDir', target==='source'?'dist-pilot-lab':'dist-pilot-restore'], { cwd: repo, encoding: 'utf8',
  env: { ...process.env, VITE_SUPABASE_URL: lab.origin, VITE_SUPABASE_ANON_KEY: lab.secrets.anon_key, VITE_MAPEO_TRIAL_ORIGIN: lab.origin, VITE_MAPEO_COMMERCIAL_PHASE1: 'true', VITE_MAPEO_PILOT_ORIGINS: [lab.origin,...JSON.parse(readFileSync(runtime+'/tls.json','utf8')).https_origins].join(','), VITE_MAPEO_COMMERCIAL_PHASE2: 'true', VITE_MAPEO_OPERATIONS_CENTER:process.env.MAPEO_OPERATIONS_BEFORE==='1'?'false':'true' } })
if (result.status !== 0) throw safeError(result.stderr)
console.log(result.stdout)
if (result.stderr) console.log(result.stderr)
