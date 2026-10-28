export const timeZone = 'America/Guayaquil'
export function localTime(value: string) {
  return new Intl.DateTimeFormat('es-EC', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value))
}
export function localDate(value: string) {
  return new Intl.DateTimeFormat('es-EC', { timeZone, day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value))
}
