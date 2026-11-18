import type { Bounds, MapFeature } from './types'
export type DisplayFeature = MapFeature & { members: Bounds[]; overlapping?: MapFeature[] }
type Point = { x: number; y: number }
/** Merge overlapping symbols, never pharmacy identities or master coordinates.
 * Backend groups are disjoint. Counts/states add exactly; the only new position
 * is the weighted centroid of a display cluster, never an individual pharmacy.
 */
export function layoutMapFeatures(features:MapFeature[],project:(f:MapFeature)=>Point,spacing=36,squareTargets=false):DisplayFeature[] {
 let current:DisplayFeature[]=features.map(f=>({...f,members:[f.bounds]}))
 for(;;){
  const points=current.map(project),parents=current.map((_,i)=>i),buckets=new Map<string,number[]>()
  function root(i:number):number{while(parents[i]!==i){parents[i]=parents[parents[i]!]!;i=parents[i]!}return i}
  for(let i=0;i<current.length;i++){
   const p=points[i]!,gx=Math.floor(p.x/spacing),gy=Math.floor(p.y/spacing)
   for(let x=gx-1;x<=gx+1;x++)for(let y=gy-1;y<=gy+1;y++)for(const j of buckets.get(`${x}:${y}`)??[]){const q=points[j]!;if(squareTargets?Math.abs(p.x-q.x)<spacing&&Math.abs(p.y-q.y)<spacing:Math.hypot(p.x-q.x,p.y-q.y)<spacing)parents[root(i)]=root(j)}
   const key=`${gx}:${gy}`,bucket=buckets.get(key)??[];bucket.push(i);buckets.set(key,bucket)
  }
  const groups=new Map<number,DisplayFeature[]>()
  current.forEach((f,i)=>{const key=root(i),group=groups.get(key)??[];group.push(f);groups.set(key,group)})
  if(groups.size===current.length)return current
  current=Array.from(groups.values(),group=>{
   if(group.length===1)return group[0]!
   const count=group.reduce((n,f)=>n+f.count,0)
   return {key:group.map(f=>f.key).join('|'),id:null,name:null,count,status:'cluster',verified_at:null,verified_product:null,
    latitude:group.reduce((n,f)=>n+f.latitude*f.count,0)/count,longitude:group.reduce((n,f)=>n+f.longitude*f.count,0)/count,
    states:{disponible:group.reduce((n,f)=>n+f.states.disponible,0),agotado:group.reduce((n,f)=>n+f.states.agotado,0),no_comercializa:group.reduce((n,f)=>n+f.states.no_comercializa,0),sin_informacion:group.reduce((n,f)=>n+f.states.sin_informacion,0)},
    bounds:{west:Math.min(...group.map(f=>f.bounds.west)),east:Math.max(...group.map(f=>f.bounds.east)),south:Math.min(...group.map(f=>f.bounds.south)),north:Math.max(...group.map(f=>f.bounds.north))},members:group.flatMap(f=>f.members)}
  })
 }
}
export function insideFeature(latitude:number|null,longitude:number|null,feature:DisplayFeature){return latitude!==null&&longitude!==null&&feature.members.some(b=>latitude>=b.south&&latitude<=b.north&&longitude>=b.west&&longitude<=b.east)}
