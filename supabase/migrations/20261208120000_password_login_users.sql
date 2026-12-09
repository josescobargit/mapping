-- Ingreso con usuario y contraseña. El administrador global crea las cuentas.
-- Cada usuario se guarda en Auth como <usuario>@usuarios.mapeo.test (correo interno, nunca se envía).
-- El registro público sigue deshabilitado (DISABLE_SIGNUP=true).
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
GRANT mapeo_identity_admin,mapeo_authz TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT EXECUTE ON FUNCTION private.global_admin(),private.require_global_admin(text),public.admin_set_user_access(uuid,text,text,boolean,uuid[],text) TO postgres;

CREATE FUNCTION private.login_email(username text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $f$
 SELECT lower(btrim(username))||'@usuarios.mapeo.test';
$f$;
CREATE FUNCTION private.check_username(username text) RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $f$
BEGIN
 IF username IS NULL OR lower(btrim(username)) !~ '^[a-z0-9][a-z0-9._-]{2,39}$' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Usuario inválido: 3–40 caracteres, letras, números, punto, guion o guion bajo';
 END IF;
END;$f$;
CREATE FUNCTION private.check_password(password text) RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $f$
BEGIN
 IF password IS NULL OR length(password) NOT BETWEEN 8 AND 72 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='La contraseña debe tener entre 8 y 72 caracteres';
 END IF;
END;$f$;

-- Crea la identidad Auth con contraseña. Sólo mantenimiento (postgres) o las RPC de abajo.
CREATE FUNCTION private.create_login_user(username text,full_name text,password text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE target uuid:=gen_random_uuid(); mail text; now_at timestamptz:=statement_timestamp();
BEGIN
 PERFORM private.check_username(username); PERFORM private.check_password(password);
 IF full_name IS NULL OR length(btrim(full_name)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nombre obligatorio (1–120 caracteres)'; END IF;
 mail:=private.login_email(username);
 IF EXISTS(SELECT 1 FROM auth.users WHERE lower(email)=mail) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Ese usuario ya existe'; END IF;
 INSERT INTO auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,
  confirmation_token,recovery_token,email_change_token_new,email_change,email_change_token_current,phone_change,phone_change_token,reauthentication_token)
 VALUES(target,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',mail,extensions.crypt(password,extensions.gen_salt('bf',10)),now_at,
  '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now_at,now_at,'','','','','','','','');
 INSERT INTO auth.identities(provider_id,user_id,identity_data,provider,created_at,updated_at)
 VALUES(target::text,target,jsonb_build_object('sub',target::text,'email',mail,'email_verified',true,'phone_verified',false),'email',now_at,now_at);
 -- El trigger M01 ya creó perfil y acceso inactivo.
 UPDATE public.profiles SET full_name=btrim(create_login_user.full_name) WHERE id=target;
 RETURN target;
END;$f$;
REVOKE ALL ON FUNCTION private.login_email(text),private.check_username(text),private.check_password(text),private.create_login_user(text,text,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.admin_create_user(username text,full_name text,password text,new_role text,new_scope text,zone_ids uuid[]) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE target uuid;
BEGIN
 PERFORM private.require_global_admin('Alta de usuario '||coalesce(lower(btrim(username)),''));
 target:=private.create_login_user(username,full_name,password);
 PERFORM public.admin_set_user_access(target,new_role,new_scope,true,coalesce(zone_ids,'{}'),'Alta de usuario '||lower(btrim(username)));
 RETURN target;
END;$f$;

CREATE FUNCTION public.admin_set_password(target_user uuid,password text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 PERFORM private.require_global_admin('Cambio de contraseña');
 PERFORM private.check_password(password);
 UPDATE auth.users SET encrypted_password=extensions.crypt(password,extensions.gen_salt('bf',10)),updated_at=statement_timestamp()
 WHERE id=target_user AND email LIKE '%@usuarios.mapeo.test' AND deleted_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Usuario no encontrado'; END IF;
END;$f$;

CREATE FUNCTION public.admin_set_full_name(target_user uuid,full_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 PERFORM private.require_global_admin('Cambio de nombre');
 IF full_name IS NULL OR length(btrim(full_name)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nombre obligatorio (1–120 caracteres)'; END IF;
 UPDATE public.profiles SET full_name=btrim(admin_set_full_name.full_name) WHERE id=target_user;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Usuario no encontrado'; END IF;
END;$f$;

CREATE FUNCTION public.admin_list_users() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo administrador global'; END IF;
 RETURN jsonb_build_object(
  'users',(SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',a.user_id,'username',split_part(u.email,'@',1),'full_name',p.full_name,'role',a.role_code,'scope',a.scope_mode,'active',a.active,
    'password_login',u.email LIKE '%@usuarios.mapeo.test','last_sign_in_at',u.last_sign_in_at,
    'zones',(SELECT coalesce(jsonb_agg(zone_id ORDER BY zone_id),'[]') FROM private.user_zones WHERE user_id=a.user_id)
   ) ORDER BY a.active DESC,p.full_name),'[]')
   FROM private.user_access a JOIN public.profiles p ON p.id=a.user_id JOIN auth.users u ON u.id=a.user_id WHERE u.deleted_at IS NULL),
  'cities',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'active',active) ORDER BY name),'[]') FROM public.cities),
  'zones',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'city_id',city_id,'code',code,'name',name,'active',active) ORDER BY name),'[]') FROM public.zones));
END;$f$;

REVOKE ALL ON FUNCTION public.admin_create_user(text,text,text,text,text,uuid[]),public.admin_set_password(uuid,text),public.admin_set_full_name(uuid,text),public.admin_list_users() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_create_user(text,text,text,text,text,uuid[]),public.admin_set_password(uuid,text),public.admin_set_full_name(uuid,text),public.admin_list_users() TO authenticated;
GRANT mapeo_identity_admin,mapeo_authz TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
