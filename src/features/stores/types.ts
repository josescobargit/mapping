export type StoreData = {name:string;address:string;business_reference:string|null;latitude:number|null;longitude:number|null}
export type Store = StoreData & {gps_radius_m?:number;id:string;code:string;zone_id:string;chain_id:string|null;active:boolean;row_version:number;created_at:string;updated_at:string}
export type Chain = {id:string;name:string;active:boolean;row_version:number}
export type Zone = {id:string;name:string;city_id:string;active:boolean}
export type City = {id:string;name:string;active:boolean}
export type Catalogues = {cities:City[];zones:Zone[];chains:Chain[]}
export type StoreRequest = {id:string;requested_by:string;zone_id:string;chain_id:string|null;proposed_fields:StoreData;status:'pending'|'approved'|'rejected';reason:string|null;store_id:string|null;created_at:string;reviewed_at:string|null}
export type Candidate = Pick<Store,'id'|'code'|'name'|'address'|'active'|'latitude'|'longitude'>
export type Assignment = {id:string;user_id:string;full_name:string;kind:'supervisor'|'field';assigned_at:string;revoked_at:string|null;reason:string}
export type Person = {id:string;full_name:string;role_code:'supervisor'|'field'}
export type History = {at:string;action:string;reason?:string;changes?:{before:Record<string,unknown>|null;after:Record<string,unknown>|null}}
export type StoreFilters = {search:string;zone:string;chain:string;independent:boolean;status:'all'|'active'|'inactive';page:number}
export const emptyFilters:StoreFilters={search:'',zone:'',chain:'',independent:false,status:'all',page:0}
export type StoreWrite={id:string|null;zone:string;chain:string|null;data:StoreData;active:boolean;version:number|null;key:string;reason:string;duplicateReason:string|null}
export interface StoreRepository {
 catalogues():Promise<Catalogues>
 list(filters:StoreFilters):Promise<{rows:Store[];total:number}>
 get(id:string):Promise<Store|null>
 save(input:StoreWrite):Promise<string>
 candidates(zone:string,data:StoreData,excluding:string|null):Promise<Candidate[]>
 request(input:Pick<StoreWrite,'zone'|'chain'|'data'|'key'>):Promise<string>
 requests(status:string,page:number):Promise<{rows:StoreRequest[];total:number;userId:string|null}>
 decide(id:string,decision:'approved'|'rejected',reason:string,existing:string|null,key:string,duplicateReason:string|null):Promise<string|null>
 saveChain(id:string|null,name:string,active:boolean,version:number|null,key:string,reason:string):Promise<string>
 people(zone:string):Promise<Person[]>
 assignments(store:string):Promise<Assignment[]>
 setAccess(store:string,user:string,kind:'supervisor'|'field',active:boolean,reason:string):Promise<void>
 history(store:string):Promise<History[]>
}
export type Drafts = Map<string,unknown>
export function storeData(input:{name:string;address:string;reference:string;latitude:string;longitude:string}):StoreData {
 const lat=input.latitude.trim(),lon=input.longitude.trim()
 if(!input.name.trim()||!input.address.trim())throw Error('Completa nombre y dirección.')
 if((lat==='')!==(lon===''))throw Error('Completa ambas coordenadas o deja ambas vacías.')
 const latitude=lat===''?null:Number(lat),longitude=lon===''?null:Number(lon)
 if(latitude!==null&&(!Number.isFinite(latitude)||latitude < -90||latitude >90||longitude===null||!Number.isFinite(longitude)||longitude < -180||longitude >180))throw Error('Coordenadas fuera de rango WGS84.')
 return {name:input.name.trim(),address:input.address.trim(),business_reference:input.reference.trim()||null,latitude,longitude}
}
