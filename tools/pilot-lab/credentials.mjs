import {credentials} from './vault.mjs'
const role=process.argv[2]??'admin'
if(!['admin','supervisor','fieldA','fieldB'].includes(role))throw Error('Solo perfiles ficticios iniciales.')
if(!process.stdout.isTTY)throw Error('Muestra las credenciales solo en una terminal interactiva local, sin redirección ni logs.')
const account=credentials()[role]
process.stdout.write('Cuenta ficticia del laboratorio: '+account.username+'\nContraseña: '+account.password+'\nNo copiar a Git, capturas ni informes.\n')
