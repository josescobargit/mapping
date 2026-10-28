/* global process */
import{executionFixtures}from'./m04-fixtures.mjs'
import{sql,literal}from'../scripts/local-db.mjs'
export async function offlineFixtures(){if(process.env.MAPEO_M07_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Autoriza fixtures M07 explícitamente.');const old=process.env.MAPEO_M04_ALLOW_FIXTURES;process.env.MAPEO_M04_ALLOW_FIXTURES='LOCAL_DESECHABLE_AUTORIZADO';let f;try{f=await executionFixtures()}finally{if(old===undefined)delete process.env.MAPEO_M04_ALLOW_FIXTURES;else process.env.MAPEO_M04_ALLOW_FIXTURES=old}const ids=Object.values(f.actors).map(a=>a.id);return{...f,cleanup:async()=>{sql(`DELETE FROM private.offline_receipts WHERE actor_id IN(${ids.map(literal)})`);await f.cleanup()}}}
