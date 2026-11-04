import { personnelRequest } from './backend/personnel.mjs';
// Cloudflare Pages advanced mode. Only listed application routes reach Supabase.
const RPCS = new Set(__RPC_LIST__);
const STATIC_PATHS = new Set(__STATIC_LIST__);
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
function secure(response){const h=new Headers(response.headers);for(const k of ['set-cookie','server','access-control-allow-origin','access-control-allow-credentials','content-length'])h.delete(k);for(const[k,v]of Object.entries({'cache-control':'no-store','content-security-policy':CSP,'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','permissions-policy':'geolocation=(self), camera=(self), microphone=()'}))h.set(k,v);return new Response(response.body,{status:response.status,headers:h})}
const deny=(status,code)=>secure(Response.json({error:code},{status}));
export default {
 async fetch(request,env){
  let app,api;try{app=new URL(env.APP_ORIGIN);api=new URL(env.SUPABASE_URL);if(app.protocol!=='https:'||!/^https:\/\/[a-z0-9][a-z0-9-]*\.pages\.dev$/.test(app.origin)||app.href!==app.origin+'/'||!/^https:\/\/[a-z0-9]{10,32}\.supabase\.co$/.test(api.origin)||api.href!==api.origin+'/')return deny(503,'INVALID_CONFIGURATION');if(!env.SUPABASE_PUBLIC_KEY||env.SUPABASE_PUBLIC_KEY.startsWith('sb_secret_'))return deny(503,'INVALID_PUBLIC_KEY');if(!env.SUPABASE_PUBLIC_KEY.startsWith('sb_publishable_')){const claims=JSON.parse(atob(env.SUPABASE_PUBLIC_KEY.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(claims.role!=='anon')return deny(503,'PRIVILEGED_PUBLIC_KEY')}}catch{return deny(503,'INVALID_CONFIGURATION')}
  const url=new URL(request.url);if(url.origin!==app.origin)return deny(403,'HOST_NOT_ALLOWED');const origin=request.headers.get('origin');if(origin&&origin!==app.origin)return deny(403,'ORIGIN_NOT_ALLOWED');if(url.pathname.includes('%')||url.pathname.includes('//'))return deny(404,'PATH_NOT_ALLOWED');
  const path=url.pathname,method=request.method;let allowed=false;
  if(api.origin!=='https://lasizyfwmtnsvqxzobbw.supabase.co')return deny(503,'ACCEPTANCE_PROJECT_REQUIRED');
  if(path==='/admin/v1/operations')return secure(await personnelRequest(request,env));
  if(/^\/auth\/v1\/(verify|token|logout)$/.test(path))allowed=method==='POST';
  if(/^\/auth\/v1\/(health|settings|user)$/.test(path))allowed=method==='GET';
  if(/^\/rest\/v1\/(cities|zones|chains|stores|store_requests|visits|route_templates|form_templates)$/.test(path))allowed=['GET','HEAD'].includes(method);
  if(path.startsWith('/rest/v1/rpc/'))allowed=method==='POST'&&RPCS.has(path.slice('/rest/v1/rpc/'.length));
  const imagePath=/^\/storage\/v1\/object\/(authenticated\/)?mapeo-evidence\/[a-zA-Z0-9_.-]+(\/[a-zA-Z0-9_.-]+)*$/.test(path);
  if(imagePath)allowed=(['GET','HEAD'].includes(method)&&!!request.headers.get('authorization'))||(method==='POST'&&!path.includes('/authenticated/'));
  if(path==='/storage/v1/object/mapeo-evidence')allowed=method==='DELETE';
  if(!allowed){if(['GET','HEAD'].includes(method)&&(STATIC_PATHS.has(path)||(path==='/cartography-license'&&STATIC_PATHS.has('/cartography-license.html'))))return secure(await env.ASSETS.fetch(request));return deny(404,'PATH_NOT_ALLOWED')}
  const auth=request.headers.get('authorization');if(auth&&auth!=='Bearer '+env.SUPABASE_PUBLIC_KEY){try{const token=auth.replace(/^Bearer /i,'');if(token.startsWith('sb_secret_'))return deny(403,'PRIVILEGED_TOKEN');const payload=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role==='service_role')return deny(403,'PRIVILEGED_TOKEN')}catch{return deny(401,'INVALID_AUTHORIZATION')}}
  const bytes=Number(request.headers.get('content-length')||0);if(bytes>12*1024*1024)return deny(413,'REQUEST_TOO_LARGE');
  const headers=new Headers();for(const k of ['authorization','content-type','accept','x-client-info','x-upsert','cache-control','range','prefer']){const v=request.headers.get(k);if(v&&!(k==='authorization'&&v==='Bearer '+env.SUPABASE_PUBLIC_KEY&&env.SUPABASE_PUBLIC_KEY.startsWith('sb_publishable_')))headers.set(k,v)}headers.set('apikey',env.SUPABASE_PUBLIC_KEY);
  try{const response=await fetch(api.origin+path+url.search,{method,headers,body:['GET','HEAD'].includes(method)?undefined:request.body,redirect:'manual',signal:AbortSignal.timeout(9000)});if(response.status>=300&&response.status<400)return deny(502,'UPSTREAM_REDIRECT_BLOCKED');return secure(response)}catch{return deny(502,'UPSTREAM_UNAVAILABLE')}
 }
}
