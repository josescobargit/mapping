#!/usr/bin/env python3
"""Genera secretos locales una sola vez; nunca modifica una .env existente."""
import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import time

root = Path(__file__).resolve().parent
path = root / '.env'
values = {'POSTGRES_HOST': 'db',
 'POSTGRES_PORT': '5432',
 'POSTGRES_DB': 'postgres',
 'JWT_EXPIRY': '3600',
 'DASHBOARD_USERNAME': 'mapeo-local',
 'SUPABASE_PUBLIC_URL': 'http://127.0.0.1:54321',
 'API_EXTERNAL_URL': 'http://127.0.0.1:54321',
 'SITE_URL': 'http://127.0.0.1:5173',
 'ADDITIONAL_REDIRECT_URLS': '',
 'DISABLE_SIGNUP': 'true',
 'ENABLE_EMAIL_SIGNUP': 'false',
 'ENABLE_ANONYMOUS_USERS': 'false',
 'ENABLE_EMAIL_AUTOCONFIRM': 'false',
 'ENABLE_PHONE_SIGNUP': 'false',
 'ENABLE_PHONE_AUTOCONFIRM': 'false',
 'SMTP_HOST': 'mail',
 'SMTP_PORT': '1025',
 'SMTP_USER': '',
 'SMTP_PASS': '',
 'SMTP_ADMIN_EMAIL': 'noreply@app-mapeo.invalid',
 'SMTP_SENDER_NAME': 'APP MAPEO local',
 'MAILER_URLPATHS_INVITE': '/auth/v1/verify',
 'MAILER_URLPATHS_CONFIRMATION': '/auth/v1/verify',
 'MAILER_URLPATHS_RECOVERY': '/auth/v1/verify',
 'MAILER_URLPATHS_EMAIL_CHANGE': '/auth/v1/verify',
 'PGRST_DB_SCHEMAS': 'public',
 'PGRST_DB_MAX_ROWS': '1000',
 'PGRST_DB_EXTRA_SEARCH_PATH': 'public,extensions',
 'STUDIO_DEFAULT_ORGANIZATION': 'APP MAPEO',
 'STUDIO_DEFAULT_PROJECT': 'APP MAPEO local Compose',
 'OPENAI_API_KEY': '',
 'SUPABASE_PUBLISHABLE_KEY': '',
 'SUPABASE_SECRET_KEY': '',
 'STORAGE_TENANT_ID': 'app-mapeo-local',
 'GLOBAL_S3_BUCKET': 'app-mapeo-local',
 'REGION': 'local'}
secret = secrets.token_hex(32)

def encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()

def jwt(role):
    now = int(time.time())
    header = encode(json.dumps({'alg': 'HS256', 'typ': 'JWT'}, separators=(',', ':')).encode())
    payload = encode(json.dumps({'role': role, 'iss': 'supabase', 'iat': now, 'exp': now + 365 * 86400}, separators=(',', ':')).encode())
    token = header + '.' + payload
    return token + '.' + encode(hmac.new(secret.encode(), token.encode(), hashlib.sha256).digest())

values.update(POSTGRES_PASSWORD=secrets.token_hex(32), JWT_SECRET=secret,
              ANON_KEY=jwt('anon'), SERVICE_ROLE_KEY=jwt('service_role'),
              PG_META_CRYPTO_KEY=secrets.token_hex(16), DASHBOARD_PASSWORD=secrets.token_hex(24),
              S3_PROTOCOL_ACCESS_KEY_ID=secrets.token_hex(16), S3_PROTOCOL_ACCESS_KEY_SECRET=secrets.token_hex(32))
try:
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
except FileExistsError:
    raise SystemExit('La .env ya existe; no se sobrescribe ni se rotan secretos automáticamente.')
with os.fdopen(descriptor, 'w') as handle:
    for key, value in values.items():
        handle.write(key + '=' + value + '\n')
print('Secretos generados en infra/supabase/.env (0600); no publicar su contenido.')
