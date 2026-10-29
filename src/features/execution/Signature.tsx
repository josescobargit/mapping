import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { Drafts } from '../stores/types'

export function Signature({upload,disabled=false,drafts,draftKey}:{upload:(file:File)=>void;disabled?:boolean;drafts?:Drafts;draftKey?:string}) {
  const canvas=useRef<HTMLCanvasElement>(null),pointer=useRef<number|null>(null),[signed,setSigned]=useState(false),[error,setError]=useState('')
  const [saved]=useState(()=>draftKey?drafts?.get(draftKey) as string|undefined:undefined),[restoring,setRestoring]=useState(!!saved)
  useEffect(()=>{
    if(!saved)return
    let live=true;const image=new Image()
    image.onload=()=>{if(live){canvas.current?.getContext('2d')?.drawImage(image,0,0);setSigned(true);setRestoring(false)}}
    image.onerror=()=>{if(live){setError('No se pudo recuperar el trazo en memoria. Vuelve a dibujar la firma con conexión.');setRestoring(false)}}
    image.src=saved;return()=>{live=false}
  },[saved])
  function point(e:PointerEvent<HTMLCanvasElement>) {
    const c=e.currentTarget,r=c.getBoundingClientRect()
    return {x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}
  }
  function finish(e:PointerEvent<HTMLCanvasElement>) {
    if(pointer.current!==e.pointerId)return
    pointer.current=null
    // Sólo memoria de la identidad actual; nunca IndexedDB, caché de SW o disco.
    if(draftKey&&drafts)drafts.set(draftKey,e.currentTarget.toDataURL('image/png'))
  }
  return <div className="m04-signature"><p>Dibuja la firma con consentimiento del responsable. Se guardará como evidencia privada; no es una firma criptográfica. Requiere conexión. El trazo sin cargar sólo se conserva en memoria de esta sesión; carga la firma antes de cerrar la aplicación.</p>
    <canvas ref={canvas} width={600} height={320} aria-label="Área para trazar firma" onPointerDown={e=>{
      if(disabled||restoring||pointer.current!==null||!e.isPrimary||e.button!==0)return
      const ctx=e.currentTarget.getContext('2d');if(!ctx){setError('Este navegador no permite capturar la firma. Conserva el trabajo y usa un navegador compatible con conexión.');return}
      e.currentTarget.setPointerCapture(e.pointerId);pointer.current=e.pointerId
      const p=point(e);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineCap='round';ctx.lineJoin='round'
    }} onPointerMove={e=>{
      if(disabled||restoring||pointer.current!==e.pointerId)return
      const ctx=e.currentTarget.getContext('2d');if(!ctx)return
      const p=point(e);ctx.lineWidth=3;ctx.lineTo(p.x,p.y);ctx.stroke();setSigned(true)
    }} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}/>
    {error&&<p role="alert">{error}</p>}
    <div className="action-row"><button disabled={disabled||restoring||!signed} onClick={()=>{
      setError('');canvas.current?.toBlob(blob=>{if(blob)upload(new File([blob],'firma.png',{type:'image/png'}));else setError('No se pudo preparar la firma. El trazo sigue en pantalla; vuelve a intentar.')},'image/png')
    }}>Guardar firma privada</button><button disabled={disabled||restoring} onClick={()=>{canvas.current?.getContext('2d')?.clearRect(0,0,600,320);pointer.current=null;if(draftKey)drafts?.delete(draftKey);setSigned(false);setError('')}}>Limpiar firma</button></div>
  </div>
}
