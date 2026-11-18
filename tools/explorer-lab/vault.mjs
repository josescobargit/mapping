import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs'
const base='/Users/joseescobar/Documents/NEXXT/.local/map-explorer-v5/backend'
export function credentials() {
 const key=readFileSync(base+'/fixture-vault.key'), payload=JSON.parse(readFileSync(base+'/fixture-vault.enc','utf8'))
 const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(payload.iv,'hex'));decipher.setAuthTag(Buffer.from(payload.tag,'hex'))
 return JSON.parse(Buffer.concat([decipher.update(Buffer.from(payload.data,'hex')),decipher.final()]).toString('utf8'))
}
export function saveCredentials(value) {
 if(!existsSync(base+'/fixture-vault.key')){writeFileSync(base+'/fixture-vault.key',randomBytes(32),{mode:0o600});chmodSync(base+'/fixture-vault.key',0o600)}
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',readFileSync(base+'/fixture-vault.key'),iv)
 const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()])
 writeFileSync(base+'/fixture-vault.enc',JSON.stringify({iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data:data.toString('hex')}),{mode:0o600});chmodSync(base+'/fixture-vault.enc',0o600)
}
