import type { SupabaseClient } from '@supabase/supabase-js'
import type { Checkin, MapPoint, MarkResult, MyZone, TeamPositions, TrackingRepository } from './types'
export function createTrackingRepository(client:SupabaseClient):TrackingRepository {
  return {
    async report(latitude, longitude, accuracy) { const { error } = await client.rpc('report_position', { latitude, longitude, accuracy }); if (error) throw Error('No se pudo enviar la ubicación.') },
    async checkins(from, to) { const { data, error } = await client.rpc('team_checkins', { from_date: from, to_date: to }); if (error) throw Error(error.code === '22023' ? 'Período inválido para marcaciones (máximo 93 días).' : 'No se pudieron cargar las marcaciones.'); return data as Checkin[] },
    async points() { const { data, error } = await client.rpc('team_points'); if (error) throw Error('No se pudieron cargar los puntos.'); return data as MapPoint[] },
    async myZones() { const { data, error } = await client.from('zones').select('id,name').eq('active', true).order('name'); if (error) throw Error('No se pudieron cargar tus zonas.'); return data as MyZone[] },
    async markPoint(i) { const { data, error } = await client.rpc('field_mark_point', { name: i.name.trim(), latitude: i.latitude, longitude: i.longitude, accuracy: i.accuracy, zone: i.zone, operation_key: i.key }); if (error) throw Error(['22023', '23505', '42501'].includes(error.code ?? '') ? error.message : 'No se pudo marcar el punto. Revisa la conexión y vuelve a intentar.'); return data as MarkResult },
    async team() { const { data, error } = await client.rpc('team_positions'); if (error) throw Error(error.code === '42501' ? 'No tienes permiso para ver al equipo.' : 'No se pudo cargar la ubicación del equipo.'); return data as TeamPositions },
  }
}
