import {spawnSync} from 'node:child_process'
import {lab,repo,sourceLab,beforeOrigin} from './common.mjs'
const baseline=process.argv.includes('--baseline'),origin=baseline?beforeOrigin:lab.origin
const result=spawnSync('npm',['exec','--','vite','build','--mode','pilot-lab','--outDir',baseline?'.local/dist-visit-baseline':'.local/dist-visit-refinement'],{cwd:repo,encoding:'utf8',env:{...process.env,VITE_MAPEO_ACTOR_FILTER_FIXED:'true',VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:sourceLab.secrets.anon_key,VITE_MAPEO_TRIAL_ORIGIN:origin,VITE_MAPEO_PILOT_ORIGINS:origin,VITE_MAPEO_COMMERCIAL_PHASE1:'true',VITE_MAPEO_COMMERCIAL_PHASE2:'true',VITE_MAPEO_OPERATIONS_CENTER:'true'}})
if(result.status!==0)throw Error(result.stderr)
console.log(result.stdout);if(result.stderr)console.error(result.stderr)
