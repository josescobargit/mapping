// Keep cancellation and the deadline through body consumption, without newer AbortSignal APIs.
export async function fetchWithDeadline(input:RequestInfo|URL,init?:RequestInit):Promise<Response>{
 const controller=new AbortController()
 const parent=init?.signal??(typeof Request!=='undefined'&&input instanceof Request?input.signal:undefined)
 let timer:ReturnType<typeof setTimeout>|undefined
 const cleanup=()=>{clearTimeout(timer);parent?.removeEventListener('abort',cancel)}
 const cancel=()=>{controller.abort(parent?.reason);cleanup()}
 if(parent?.aborted)cancel()
 else parent?.addEventListener('abort',cancel,{once:true})
 timer=setTimeout(()=>{controller.abort(new DOMException('Tiempo de espera agotado.','TimeoutError'));cleanup()},10000)
 try{
  const response=await fetch(input,{...init,redirect:'error',credentials:'same-origin',signal:controller.signal})
  if(!response.body||[204,205,304].includes(response.status)){cleanup();return response}
  const reader=response.body.getReader()
  const body=new ReadableStream<Uint8Array>({
   async pull(stream){try{const next=await reader.read();if(next.done){cleanup();stream.close()}else stream.enqueue(next.value)}catch(error){cleanup();stream.error(error)}},
   async cancel(reason){try{await reader.cancel(reason)}finally{cleanup()}},
  })
  return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers})
 }catch(error){cleanup();throw error}
}
