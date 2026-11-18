import {fileURLToPath} from 'node:url'
import {mkdirSync, readFileSync, copyFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export {credentials} from '../visual-lab/vault.mjs'
export const repo=fileURLToPath(new URL('../../',import.meta.url)).replace(/\/$/,'')
export const runtime='/Users/joseescobar/Documents/NEXXT/.local/map-intelligence-v4'
export const sourceRuntime='/Users/joseescobar/Documents/NEXXT/.local/m5-20261110/source'
export const sourceLab=JSON.parse(readFileSync(sourceRuntime+'/lab.json','utf8'))
assert.equal(sourceLab.purpose,'APP_MAPEO_VISUAL_PREVIEW')
assert.equal(sourceLab.origin,'http://127.0.0.1:5251')
export const lab={...sourceLab,origin:'https://127.0.0.1:5469'}
export const beforeOrigin='https://127.0.0.1:5467'
export const output=repo+'/docs/app-mapeo-2/map-intelligence-v4/evidence'
mkdirSync(runtime,{recursive:true,mode:0o700});mkdirSync(output,{recursive:true})
copyFileSync(sourceRuntime+'/evidence-test.png',runtime+'/evidence-test.png')

export {login,rpc} from '/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-visual-refresh/tools/visual-lab/common.mjs'
export {anonymous,fixtures,service} from '/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-visual-refresh/tools/visual-lab/common.mjs'
