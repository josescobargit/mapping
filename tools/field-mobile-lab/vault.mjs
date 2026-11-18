import { createDecipheriv } from 'node:crypto'
import { readFileSync } from 'node:fs'
const base='/Users/joseescobar/Documents/NEXXT/.local/field-mobile-ux/backend'
export function credentials() {
 const key=readFileSync(base+'/fixture-vault.key'), payload=JSON.parse(readFileSync(base+'/fixture-vault.enc','utf8'))
 const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(payload.iv,'hex'));decipher.setAuthTag(Buffer.from(payload.tag,'hex'))
 return JSON.parse(Buffer.concat([decipher.update(Buffer.from(payload.data,'hex')),decipher.final()]).toString('utf8'))
}
