// TTY-only handoff: no echo, no plaintext secret file, no secret in command arguments.
import {randomBytes,createCipheriv} from 'node:crypto'
import {writeFileSync,chmodSync} from 'node:fs'
const runtime='/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110'
if(!process.stdin.isTTY)throw Error('Terminal interactiva requerida')
let value='';process.stdin.setRawMode(true);process.stdin.resume();process.stdin.setEncoding('utf8')
console.log('Esperando clave del proyecto pscextlnnehrzrzycijy; entrada oculta. No se mostrará ni guardará en texto plano.')
process.stdin.on('data',chunk=>{
 if(chunk.includes('\u0003')){process.stdin.setRawMode(false);process.exit(1)}
 value+=chunk.replace(/[\r\n]/g,'')
 if(chunk.includes('\r')||chunk.includes('\n')){
  process.stdin.setRawMode(false);process.stdin.pause()
  if(!/^sb_secret_[A-Za-z0-9_-]{30,300}$/.test(value)){console.log('Formato no admitido; no se guardó.');process.exit(1)}
  const key=randomBytes(32),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv),data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
  for(const[name,body]of [['server-vault.key',key],['server-vault.enc',JSON.stringify({project_ref:'pscextlnnehrzrzycijy',iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data:data.toString('hex')})]]){writeFileSync(runtime+'/'+name,body,{mode:0o600});chmodSync(runtime+'/'+name,0o600)}
  value='';console.log('\nSecreto cifrado guardado. Ningún secreto fue impreso.');process.exit(0)
 }
})
