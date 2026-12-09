import type { SupabaseClient } from '@supabase/supabase-js'
import type { Checkin, MapPoint, MarkResult, MyZone, NearPoint, PointCatalog, TeamPositions, TrackingRepository } from './types'
import { preparePhoto } from '../execution/repository'
import { validateImage } from '../execution/types'

const known = (e:{ code?:string; message:string }, fallback:string) => ['22023', '23505', '42501'].includes(e.code ?? '') ? e.message : fallback
const extension:Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
export function createTrackingRepository(client:SupabaseClient):TrackingRepository {
  return {
    async report(latitude, longitude, accuracy) { const { error } = await client.rpc('report_position', { latitude, longitude, accuracy }); if (error) throw Error('No se pudo enviar la ubicación.') },
    async checkins(from, to) { const { data, error } = await client.rpc('team_checkins', { from_date: from, to_date: to }); if (error) throw Error(error.code === '22023' ? 'Período inválido para marcaciones (máximo 93 días).' : 'No se pudieron cargar las marcaciones.'); return data as Checkin[] },
    async points() { const { data, error } = await client.rpc('team_points'); if (error) throw Error('No se pudieron cargar los puntos.'); return data as MapPoint[] },
    async myZones() { const { data, error } = await client.from('zones').select('id,name').eq('active', true).order('name'); if (error) throw Error('No se pudieron cargar tus zonas.'); return data as MyZone[] },
    async catalog(includeInactive = false) { const { data, error } = await client.rpc('point_catalog', { include_inactive: includeInactive }); if (error) throw Error('No se pudo cargar el catálogo.'); return data as PointCatalog },
    async saveCatalogItem(i) { const { error } = await client.rpc('point_catalog_save', { target: i.id, kind: i.kind, name: i.name, variant: i.variant, presentation: i.presentation, enabled: i.active }); if (error) throw Error(known(error, 'No se pudo guardar.')) },
    async near(latitude, longitude) { const { data, error } = await client.rpc('field_point_near', { latitude, longitude }); if (error) return null; return (data ?? null) as NearPoint | null },
    async saveVisit(i, status) {
      const { data: auth } = await client.auth.getUser(); const uid = auth.user?.id; if (!uid) throw Error('Tu sesión terminó. Vuelve a ingresar.')
      const photos:string[] = []
      for (const [n, file] of i.photos.entries()) {
        status(`Subiendo foto ${n + 1} de ${i.photos.length}…`)
        const prepared = await preparePhoto(file); validateImage(prepared)
        const path = `puntos/${uid}/${i.key}/${n + 1}.${extension[prepared.type]}`
        const up = await client.storage.from('mapeo-evidence').upload(path, prepared, { upsert: false, contentType: prepared.type })
        // En un reintento la foto ya puede estar subida: eso no es un error.
        if (up.error && !/exist|duplicate/i.test(up.error.message)) throw Error('No se pudo subir una foto. Revisa la conexión y vuelve a intentar; lo escrito se conserva.')
        photos.push(path)
      }
      status('Guardando visita…')
      const { data, error } = await client.rpc('field_save_visit', { data: { operation_key: i.key, latitude: i.latitude, longitude: i.longitude, accuracy: i.accuracy, zone: i.zone,
        name: i.name.trim(), chain_kind: i.chain_kind, chain_id: i.chain_id, chain_proposal: i.chain_proposal.trim(), address: i.address.trim(),
        products: i.products, activity_ids: i.activity_ids, category_id: i.category_id, note: i.note.trim(), photos } })
      if (error) throw Error(known(error, 'No se pudo guardar la visita. Revisa la conexión y vuelve a intentar; lo escrito se conserva.'))
      return data as MarkResult
    },
    async photoUrl(path) { const { data, error } = await client.storage.from('mapeo-evidence').createSignedUrl(path, 600); if (error || !data) throw Error('Foto no disponible.'); return data.signedUrl },
    async team() { const { data, error } = await client.rpc('team_positions'); if (error) throw Error(error.code === '42501' ? 'No tienes permiso para ver al equipo.' : 'No se pudo cargar la ubicación del equipo.'); return data as TeamPositions },
  }
}
