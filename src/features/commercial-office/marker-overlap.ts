import type { MapFeature } from './types'

type Point={x:number;y:number}
/** Hit candidates only: never merge, move, or suppress the underlying markers. */
export function markerHitIndex<T extends MapFeature>(features:T[],project:(feature:T)=>Point){
 const cells=new Map<string,{feature:T;point:Point}[]>(),positions=new Map<string,number>(),counts=new Map<string,number>(),size=44
 for(const feature of features){
  const point=project(feature),key=`${Math.floor(point.x/size)}:${Math.floor(point.y/size)}`,cell=cells.get(key)??[]
  cell.push({feature,point});cells.set(key,cell)
  const position=`${feature.latitude}:${feature.longitude}`;positions.set(position,(positions.get(position)??0)+1)
 }
 return {
  at(point:Point){
   const gx=Math.floor(point.x/size),gy=Math.floor(point.y/size),matches:T[]=[]
   for(let x=gx-1;x<=gx+1;x++)for(let y=gy-1;y<=gy+1;y++)for(const entry of cells.get(`${x}:${y}`)??[]){if(Math.abs(point.x-entry.point.x)<=22&&Math.abs(point.y-entry.point.y)<=22)matches.push(entry.feature)}
   return matches.sort((a,b)=>(a.name??'').localeCompare(b.name??'')||(a.id??'').localeCompare(b.id??''))
  },
  coincident(feature:T){return positions.get(`${feature.latitude}:${feature.longitude}`)??1},
  overlapping(feature:T){
   const point=project(feature),key=`${point.x}:${point.y}`,cached=counts.get(key)
   if(cached!==undefined)return cached
   const gx=Math.floor(point.x/size),gy=Math.floor(point.y/size);let count=0
   for(let x=gx-1;x<=gx+1;x++)for(let y=gy-1;y<=gy+1;y++)for(const entry of cells.get(`${x}:${y}`)??[])if(Math.abs(point.x-entry.point.x)<=22&&Math.abs(point.y-entry.point.y)<=22)count++
   counts.set(key,count);return count
  },
 }
}
