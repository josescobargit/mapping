export function MapPlaceholder({ storeCount = 3 }: { storeCount?: number }) {
  return <div className="map-pending">
    <div className="map-label">
      <h3>Vista de mapa pendiente</h3>
      <p>El espacio de cobertura se conectará en una fase posterior. Los locales de prueba no tienen coordenadas reales.</p>
      <span className="small">{storeCount} {storeCount === 1 ? 'local de referencia' : 'locales de referencia'} · Sin ubicaciones representadas</span>
    </div>
    <div className="map-foot"><span>Sin cartografía conectada</span><span>Sin seguimiento en vivo</span></div>
  </div>
}
