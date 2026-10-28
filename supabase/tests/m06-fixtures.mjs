/* global process */
import assert from'node:assert/strict'
import{randomUUID}from'node:crypto'
import{reviewFixtures}from'./m05-fixtures.mjs'
import{sql,literal}from'../scripts/local-db.mjs'
export async function dashboardFixtures(){
 if(process.env.MAPEO_M06_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Autoriza fixtures M06 locales explícitamente.')
 const old=process.env.MAPEO_M05_ALLOW_FIXTURES;process.env.MAPEO_M05_ALLOW_FIXTURES='LOCAL_DESECHABLE_AUTORIZADO';let f
 try{f=await reviewFixtures()}finally{if(old===undefined)delete process.env.MAPEO_M05_ALLOW_FIXTURES;else process.env.MAPEO_M05_ALLOW_FIXTURES=old}
 const a=f.actors
 async function yes(p,status=200){const r=await p;assert.equal(r.status,status,JSON.stringify(r.data));return r.data}
 try{
 const dates=JSON.parse(sql("SELECT json_build_object('from',((statement_timestamp() AT TIME ZONE 'America/Guayaquil')::date-1)::text,'today',(statement_timestamp() AT TIME ZONE 'America/Guayaquil')::date::text,'to',((statement_timestamp() AT TIME ZONE 'America/Guayaquil')::date+1)::text)"))
 const chain=await yes(f.rpc('m02_save_chain',a.global,{target:null,chain_name:'Cadena sintética M06',enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Fixture M06'}));sql(`UPDATE public.stores SET chain_id=${literal(chain)} WHERE id=${literal(f.stores[0])};UPDATE public.stores SET latitude=NULL,longitude=NULL WHERE id=${literal(f.stores[1])}`)
 const noLocation=await yes(f.rpc('m02_save_store',a.global,{target:null,zone:f.zones[0],chain:null,data:{name:'PDV sin visitas ni ubicación ficticio',address:'Calle sintética adicional',business_reference:null,latitude:null,longitude:null},enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Fixture M06',duplicate_reason:null}))
 await yes(f.rpc('m03_save_assignment',a.global,{target:f.assignments[1],worker:a.fieldB.id,store:f.stores[2],service_date:dates.today,start_local:'00:00',end_local:'23:59',activities:['audit','implementation'],notes:'Implementación en curso sintética',exception_reason:null,expected_version:1,operation_key:randomUUID(),reason:'Fixture M06'}))
 await yes(f.rpc('m04_checkin',a.fieldB,{assignment:f.assignments[1],gps:{latitude:-0.2,longitude:-78.5,accuracy:5,availability:'ok'},exception_reason:null,operation_key:randomUUID()}))
 const planned=async(worker,store,date,start,end)=>yes(f.rpc('m03_save_assignment',a.global,{target:null,worker,store,service_date:date,start_local:start,end_local:end,activities:['audit'],notes:'Plan sintético M06',exception_reason:null,expected_version:null,operation_key:randomUUID(),reason:'Fixture M06'}))
 const overdue=await planned(a.fieldA.id,f.stores[0],dates.from,'08:00','09:00'),cancelled=await planned(a.fieldA.id,f.stores[0],dates.to,'10:00','11:00');await yes(f.rpc('m03_cancel_assignment',a.global,{target:cancelled,expected_version:1,operation_key:randomUUID(),reason:'Cancelación sintética M06'}),204);const future=await planned(a.fieldA.id,f.stores[0],dates.to,'08:00','09:00')
 return{...f,dates,chain,noLocation,overdue,future,cancelled,filters:{from:dates.from,to:dates.to,city:'',zone:'',chain:'',store:'',worker:'',supervisor:'',state:'all',activity:''}}
 }catch(e){await f.cleanup();throw e}
}
