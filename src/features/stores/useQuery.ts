import { useEffect,useState } from 'react'
export function useQuery<T>(load:()=>Promise<T>){
 const [state,setState]=useState<{data?:T;loading:boolean;error:string}>({loading:true,error:''})
 const [revision,setRevision]=useState(0)
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(!live)return;setState(s=>({data:s.data,loading:true,error:''}));void load().then(data=>{if(live)setState({data,loading:false,error:''})}).catch(error=>{if(live)setState({loading:false,error:error instanceof Error?error.message:'No se pudieron cargar los datos.'})})});return()=>{live=false}},[load,revision])
 return {...state,reload:()=>setRevision(x=>x+1)}
}
