import { useEffect, useState } from 'react'
import type { LocalPhoto } from './types'

/** Local preview only. The original Blob and private upload path stay unchanged. */
export function PhotoPreview({ photo, number }: { photo: LocalPhoto; number: number }) {
  const [url, setUrl] = useState(''), [failed, setFailed] = useState(false)
  useEffect(() => {
    const objectUrl = URL.createObjectURL(photo.blob)
    let active = true
    queueMicrotask(() => { if (active) setUrl(objectUrl) })
    return () => { active = false; URL.revokeObjectURL(objectUrl) }
  }, [photo.blob])
  return failed ? <span role="status">No se pudo mostrar la vista previa. Puedes quitar la foto y seleccionarla otra vez.</span> : url ? <img src={url} alt={`Vista previa de la foto ${number}`} onError={() => setFailed(true)} /> : <span>Preparando vista previa…</span>
}
