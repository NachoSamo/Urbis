// Iconografía de Urbis: un solo trazo de 1.6 en una grilla de 24, sin relleno y sin emojis.
// Los glifos de categoría se dibujan desde el objeto de la calle (contenedor, poste, rama, cable),
// no desde metáforas genéricas, para que la lista y el mapa hablen el mismo idioma.

export type IconName =
  | 'contenedor' | 'bache' | 'luminaria' | 'residuos' | 'rama' | 'cable' | 'incidencia'
  | 'mapa' | 'flota' | 'impacto' | 'buscar' | 'capas' | 'filtro' | 'cerrar' | 'volver'
  | 'reloj' | 'area' | 'camara' | 'ubicacion' | 'play' | 'pausa' | 'reiniciar' | 'info'

const paths: Record<IconName, string> = {
  // Categorías de incidencia
  contenedor: 'M5 8h14M7 8l1.2 11h7.6L17 8M9.5 5h5l.6 3h-6.2zM10 11v5M14 11v5',
  bache: 'M3 18h18M6.5 7.5h11M8.4 13.6c1-1.6 2.3-2.2 4-2 1.9.2 3 1 3.4 2.3.4 1.4-.6 2.3-2.4 2.5-2.2.3-4-.1-4.8-.9-.6-.6-.6-1.3-.2-1.9z',
  luminaria: 'M6 21V6a2.5 2.5 0 0 1 2.5-2.5H13a3.5 3.5 0 0 1 3.5 3.5v1M14 8.5h5l-1.3 4h-2.4zM3.5 21h5M19 15.5l1.6 1.2M19 12h2',
  residuos: 'M4 20c.4-3.6 1.4-6 3-7.2.6-.5 1.4-.5 2 0 1.6 1.2 2.6 3.6 3 7.2zM12.8 20c.5-4.5 1.8-7.4 3.9-8.7.5-.3 1.1-.2 1.5.2 1.4 1.5 2 4.3 1.8 8.5zM8 12.3l-.6-2.4 2.6 1M17.4 11l-.3-2.6 2.2 1.4',
  rama: 'M4 20.5 19 5M10.5 14c-1.6-1.8-1.4-3.6.6-5.4 1.8 1.8 1.7 3.6-.6 5.4zM14.8 9.6c-2.2-.9-2.7-2.5-1.6-4.9 2.3.7 2.9 2.3 1.6 4.9zM8.3 16.2c-2.4.2-3.6-.9-3.6-3.4 2.4-.2 3.6.9 3.6 3.4z',
  cable: 'M5 3.5v17M19 3.5v17M3 20.5h4M17 20.5h4M5 6.5c3.4 4.6 5.6 7 7 7s1.4-1.4 0-1.4c-2.6 0-5.2 3-6.6 8.2',
  incidencia: 'M12 3.8 21 19.5H3zM12 10v4.2M12 17.1h.01',
  // Navegación y controles
  mapa: 'M9 4.5 3.5 7v12.5L9 17m0-12.5 6 2.5m-6-2.5V17m6-10v12.5m0-12.5 5.5-2.5V17L15 19.5M9 17l6 2.5',
  flota: 'M4 16.5h16M5.5 16.5v2a1 1 0 0 1-1 1h-.5a1 1 0 0 1-1-1v-2M21 16.5v2a1 1 0 0 1-1 1h-.5a1 1 0 0 1-1-1v-2M3 16.5l1.6-5.6A2 2 0 0 1 6.5 9.5h11a2 2 0 0 1 1.9 1.4L21 16.5M6.5 13.5h11M7 19.5h10',
  impacto: 'M4 20h16M7 20v-6M12 20V8M17 20v-9M12 8l5-3.5',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5',
  capas: 'M12 3.5 3 8l9 4.5L21 8zM3.8 12 12 16.1 20.2 12M3.8 16.2 12 20.3l8.2-4.1',
  filtro: 'M3.5 5.5h17l-6.5 7.5v6l-4 2v-8z',
  cerrar: 'M6 6l12 12M18 6 6 18',
  volver: 'M14.5 5.5 8 12l6.5 6.5',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.2l3.2 2',
  area: 'M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  camara: 'M3.5 8.5h3l1.5-2.5h8l1.5 2.5h3v10h-17zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',
  ubicacion: 'M12 21.5v-3M12 5.5v-3M2.5 12h3M18.5 12h3M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z',
  play: 'M7.5 4.8 19 12 7.5 19.2z',
  pausa: 'M9 5v14M15 5v14',
  reiniciar: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.8h.01',
}

// Un tipo de incidencia → su glifo. Lo que no esté en el catálogo cae en el triángulo genérico.
const byType: Record<string, IconName> = {
  'Contenedor rebalsado': 'contenedor',
  'Bache': 'bache',
  'Luminaria apagada': 'luminaria',
  'Residuos acumulados': 'residuos',
  'Rama caída': 'rama',
  'Cable caído': 'cable',
}
export const iconForType = (type: string): IconName => byType[type] ?? 'incidencia'

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return <svg className={`icon${className ? ' ' + className : ''}`} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}
