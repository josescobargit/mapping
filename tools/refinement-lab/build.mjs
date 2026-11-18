import {spawnSync} from 'node:child_process'
import {lab,beforeOrigin,repo,sourceLab} from './common.mjs'
const before=process.argv.includes('--before'),origin=before?beforeOrigin:lab.origin
const result=spawnSync('npm',['exec','--','vite','build','--mode','pilot-lab','--outDir',before?'.local/dist-before':'.local/dist-refinement'],{cwd:repo,encoding:'utf8',env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:sourceLab.secrets.anon_key,VITE_MAPEO_TRIAL_ORIGIN:origin,VITE_MAPEO_PILOT_ORIGINS:origin,VITE_MAPEO_COMMERCIAL_PHASE1:'true',VITE_MAPEO_COMMERCIAL_PHASE2:'true',VITE_MAPEO_OPERATIONS_CENTER:'true'}})
if(result.status!==0)throw Error(result.stderr)
console.log(result.stdout);if(result.stderr)console.error(result.stderr)
