import {credentials,cloud} from './secrets.mjs'
if(!process.stdout.isTTY||!process.stdin.isTTY)throw Error('Solo terminal interactiva local; no redirigir ni capturar credenciales.')
const role=process.argv[2]??'admin',account=credentials()[role];if(!account)throw Error('Perfil ficticio no disponible.')
console.log('Piloto ficticio: '+cloud.app_origin+'\nUsuario: '+account.username+'\nContraseña: '+account.password+'\nEntrega individual; no publicar ni tomar captura.')
