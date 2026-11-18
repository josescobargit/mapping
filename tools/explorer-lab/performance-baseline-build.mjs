// Read V4 source; write only a separate V5 runtime bundle. No source backend used.
import {spawnSync} from 'node:child_process'
import {runtime,sourceLab} from './common.mjs'
const origin='https://127.0.0.1:5473'
const result=spawnSync('npm',['exec','--','vite','build','--mode','pilot-lab','--outDir',runtime+'/performance-v4-build','--emptyOutDir'],{cwd:'/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-map-intelligence-v4',encoding:'utf8',env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:sourceLab.secrets.anon_key,VITE_MAPEO_TRIAL_ORIGIN:origin,VITE_MAPEO_PILOT_ORIGINS:origin,VITE_MAPEO_COMMERCIAL_PHASE1:'true',VITE_MAPEO_COMMERCIAL_PHASE2:'true',VITE_MAPEO_OPERATIONS_CENTER:'true'}})
if(result.status!==0)throw Error(result.stderr)
console.log('V4 comparison bundle built in V5 runtime; original source/backend untouched.')
