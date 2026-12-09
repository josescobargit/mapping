import type { SupabaseClient } from '@supabase/supabase-js'
import type { TeamPositions, TrackingRepository } from './types'
export function createTrackingRepository(client:SupabaseClient):TrackingRepository {
  return {
    async report(latitude, longitude, accuracy) { const { error } = await client.rpc('report_position', { latitude, longitude, accuracy }); if (error) throw Error('No se pudo enviar la ubicación.') },
    async team() { const { data, error } = await client.rpc('team_positions'); if (error) throw Error(error.code === '42501' ? 'No tienes permiso para ver al equipo.' : 'No se pudo cargar la ubicación del equipo.'); return data as TeamPositions },
  }
}
