/* global console, process */
// Mantenimiento local de cuentas con usuario y contraseña.
//   node supabase/scripts/usuarios.mjs crear-admin USUARIO "Nombre completo"
//   node supabase/scripts/usuarios.mjs clave USUARIO
// La contraseña se pide por teclado (no se muestra ni queda en el historial).
import { createInterface } from 'node:readline'
import { verifyLocal, sql, literal } from './local-db.mjs'

function ask(question, hidden = false) {
  return new Promise(resolve => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    if (hidden) rl._writeToOutput = text => { if (text.includes(question)) process.stdout.write(question) }
    rl.question(question, answer => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer) })
  })
}
async function newPassword() {
  const first = await ask('Contraseña (mín. 8 caracteres): ', true)
  const second = await ask('Repite la contraseña: ', true)
  if (first !== second) throw Error('Las contraseñas no coinciden.')
  if (first.length < 8 || first.length > 72) throw Error('La contraseña debe tener entre 8 y 72 caracteres.')
  return first
}
function usernameOf(value) {
  const username = String(value ?? '').trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) throw Error('Usuario inválido: 3–40 caracteres, letras, números, punto, guion o guion bajo.')
  return username
}

const [action, rawUser, ...rest] = process.argv.slice(2)
try {
  if (!['crear-admin', 'clave'].includes(action) || !rawUser) throw Error('Uso: node supabase/scripts/usuarios.mjs crear-admin USUARIO "Nombre" | clave USUARIO')
  const username = usernameOf(rawUser)
  verifyLocal()
  if (action === 'crear-admin') {
    const name = rest.join(' ').trim() || username
    const password = await newPassword()
    sql(`BEGIN; SELECT pg_advisory_xact_lock(741923,1); SET LOCAL app.audit_reason='Alta de administrador global por mantenimiento local';
      SELECT set_config('app.new_user', private.create_login_user(${literal(username)},${literal(name)},${literal(password)})::text, true);
      UPDATE private.user_access SET role_code='admin',scope_mode='global',active=true WHERE user_id=current_setting('app.new_user')::uuid; COMMIT;`)
    console.log(`Administrador "${username}" creado. Ya puede ingresar con su usuario y contraseña.`)
  } else {
    const password = await newPassword()
    const updated = sql(`UPDATE auth.users SET encrypted_password=extensions.crypt(${literal(password)},extensions.gen_salt('bf',10)),updated_at=now() WHERE email=private.login_email(${literal(username)}) AND deleted_at IS NULL RETURNING id;`).trim()
    if (!updated) throw Error('No existe ese usuario.')
    console.log(`Contraseña de "${username}" actualizada.`)
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
