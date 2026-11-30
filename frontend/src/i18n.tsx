import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

// Idioma global de la app. La clave de cada texto es el español original:
// en "es" se muestra tal cual y en "en" se busca en el diccionario (si falta, queda en español).
export type Lang = 'es' | 'en'
export type Vars = Record<string, string | number>
export type Translate = (text: string, vars?: Vars) => string

const storageKey = 'urbis-lang'
const locales: Record<Lang, string> = { es: 'es-AR', en: 'en-US' }
const titles: Record<Lang, string> = { es: 'Urbis | Incidencias urbanas', en: 'Urbis | Urban incidents' }

function readLang(): Lang {
  try {
    return localStorage.getItem(storageKey) === 'en' ? 'en' : 'es'
  } catch {
    return 'es'
  }
}

// Reemplaza {nombre} por el valor de vars. Lo que no tenga valor queda tal cual.
function interpolate(text: string, vars?: Vars) {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match))
}

function translate(lang: Lang, text: string, vars?: Vars) {
  return interpolate(lang === 'en' ? en[text] ?? text : text, vars)
}

type LanguageValue = { lang: Lang; setLang: (lang: Lang) => void; t: Translate; locale: string }

const LanguageContext = createContext<LanguageValue>({
  lang: 'es',
  setLang: () => {},
  t: (text, vars) => translate('es', text, vars),
  locale: locales.es,
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readLang)
  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // Sin almacenamiento (modo privado o bloqueado): el cambio vale solo para esta visita.
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = titles[lang]
  }, [lang])

  const value = useMemo<LanguageValue>(() => ({
    lang,
    setLang,
    locale: locales[lang],
    t: (text, vars) => translate(lang, text, vars),
  }), [lang, setLang])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  return useContext(LanguageContext)
}

// Pastilla con las dos banderas. Se muestra en el header de la landing, de la app y de impacto.
// El texto visible es la sigla; el nombre completo queda como aria-label (cumple «label in name»).
const options: { value: Lang; flag: string; short: string; name: string }[] = [
  { value: 'es', flag: '/flags/ar.svg', short: 'ES', name: 'Español' },
  { value: 'en', flag: '/flags/us.svg', short: 'EN', name: 'English' },
]

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, setLang, t } = useLanguage()
  return <div className={className ? `lang-toggle ${className}` : 'lang-toggle'} role="group" aria-label={t('Idioma')}>
    {options.map(option => <button key={option.value} type="button" aria-pressed={lang === option.value} aria-label={option.name}
      onClick={() => setLang(option.value)}>
      <img src={option.flag} alt="" width={18} height={18} />
      {option.short}
    </button>)}
  </div>
}

// Diccionario español -> inglés. Las claves son el texto español exacto (incluidos los {variables}).
// Los nombres propios (Urbis, Córdoba, Guardia Urbana, COYS, Cordobeses en Alerta, calles y barrios) no se traducen.
const en: Record<string, string> = {
  // Glosario general
  'Idioma': 'Language',
  'Mapa': 'Map',
  'Flota': 'Fleet',
  'Impacto': 'Impact',
  'Vistas': 'Views',
  'Área': 'Area',
  'Tipo': 'Type',
  'Estado': 'Status',
  'Policía': 'Police',
  'Detectada': 'Detected',
  'Área avisada': 'Area notified',
  'Posiblemente resuelta': 'Possibly resolved',
  'Resolución confirmada': 'Resolution confirmed',
  'Baja': 'Low',
  'Media': 'Medium',
  'Alta': 'High',
  'Extrema': 'Extreme',
  'Sin asignar': 'Unassigned',
  'Contenedor rebalsado': 'Overflowing container',
  'Bache': 'Pothole',
  'Luminaria apagada': 'Streetlight out',
  'Residuos acumulados': 'Accumulated waste',
  'Rama caída': 'Fallen branch',
  'Cable caído': 'Fallen cable',

  // Áreas, fuentes y direcciones de los datos
  'Empresa recolectora': 'Waste collection company',
  'Vía pública': 'Public roads',
  'Alumbrado': 'Street lighting',
  'Higiene urbana': 'Urban hygiene',
  'Arbolado urbano': 'Urban forestry',
  'Móvil COYS': 'COYS vehicle',
  'Móvil policial': 'Police vehicle',
  'Oncativo y Rivadavia': 'Oncativo and Rivadavia',
  'Belgrano y Fructuoso Rivera': 'Belgrano and Fructuoso Rivera',
  '9 de Julio y General Paz': '9 de Julio and General Paz',
  'Buenos Aires y San Lorenzo': 'Buenos Aires and San Lorenzo',
  'Colón y Santa Fe': 'Colón and Santa Fe',
  '27 de Abril y Belgrano': '27 de Abril and Belgrano',
  'Estrada y Buenos Aires': 'Estrada and Buenos Aires',
  'Av. General Paz y Santa Rosa': 'Av. General Paz and Santa Rosa',
  '{street} al {number} aprox., entre {first} y {second}': '{street} at {number} approx., between {first} and {second}',

  // Ticket: detalle, estados y próximos pasos
  'Detalle del ticket {id}': 'Ticket {id} details',
  'Cerrar': 'Close',
  '{type} · imagen ilustrativa': '{type} · illustrative image',
  'Imagen ilustrativa del tipo de incidencia': 'Illustrative image of this incident type',
  'Estado de la incidencia': 'Incident status',
  'Resuelta (simulada)': 'Resolved (simulated)',
  'Activa': 'Active',
  'Estado del aviso': 'Notice status',
  'Enviado (simulado)': 'Sent (simulated)',
  'Pendiente': 'Pending',
  'Incidencia vinculada': 'Linked incident',
  'Referencia GPS': 'GPS reference',
  'Cámara': 'Camera',
  'Incidencia': 'Incident',
  'Precisión sin dato': 'Accuracy unknown',
  'Área responsable': 'Responsible area',
  'Última observación': 'Last observation',
  'Sin dato': 'No data',
  'Gravedad': 'Severity',
  'Avistamientos': 'Sightings',
  'Auditoría del ticket': 'Ticket audit',
  'Gestiones y confirmaciones simuladas.': 'Simulated actions and confirmations.',
  'Próximo paso': 'Next step',
  'El área responsable confirmó la atención en este escenario simulado.': 'The responsible area confirmed the response in this simulated scenario.',
  'Enviar aviso al área responsable.': 'Send a notice to the responsible area.',
  'Esperar una nueva pasada para verificar el estado.': 'Wait for a new pass to check the status.',
  'Confirmar si la incidencia fue atendida.': 'Confirm whether the incident was addressed.',

  // Auditoría del ticket
  'Aviso delegado a {area}': 'Notice delegated to {area}',
  'Se asignó el ticket al área responsable con su ubicación y evidencia. La entrega es simulada.': 'The ticket was assigned to the responsible area with its location and evidence. Delivery is simulated.',
  'Sistema de derivación de Urbis': 'Urbis routing system',
  'Sistema de verificación de Urbis': 'Urbis verification system',
  '{source} registró una nueva pasada. Se requiere confirmación del área para dar el problema por resuelto.': '{source} recorded a new pass. The area must confirm the issue before it is marked as resolved.',
  'La incidencia no volvió a detectarse': 'The incident was not detected again',
  'Sistema de visión de Urbis': 'Urbis vision system',
  'Detección incorporada al ticket': 'Detection added to ticket',
  '{source} · {confidence}% de confianza. Se conservó la evidencia del avistamiento.': '{source} · {confidence}% confidence. The sighting evidence was kept.',
  'Agente conversacional de Urbis': 'Urbis conversational agent',
  'Agente conversacional de Urbis · confirmación de Alumbrado': 'Urbis conversational agent · Street lighting confirmation',
  'Coordinación con Higiene urbana': 'Coordination with Urban hygiene',
  'El agente reunió la ubicación y la evidencia, comunicó el caso a Higiene urbana y solicitó una confirmación de atención. La resolución sigue pendiente.': 'The agent gathered the location and evidence, reported the case to Urban hygiene and requested confirmation of the response. Resolution is still pending.',
  'Seguimiento con Alumbrado': 'Follow-up with Street lighting',
  'El agente compartió el ticket con Alumbrado y consultó el estado de la intervención.': 'The agent shared the ticket with Street lighting and checked the status of the work.',
  'Resolución confirmada por el área': 'Resolution confirmed by the area',
  'Alumbrado confirmó que restableció la luminaria. El agente registró la respuesta y cerró la gestión del caso.': 'Street lighting confirmed that the streetlight was restored. The agent logged the response and closed the case.',
  'Ticket delegado a EPEC': 'Ticket delegated to EPEC',
  'La incidencia de cable caído fue derivada a EPEC con ubicación y evidencia. Queda pendiente la confirmación de atención de la entidad.': 'The fallen cable incident was routed to EPEC with location and evidence. The utility still needs to confirm the response.',

  // Avisos emergentes del recorrido de la demo
  'Nueva detección · {type}': 'New detection · {type}',
  '{where} → aviso automático a {area}': '{where} → automatic notice to {area}',
  'Nuevo avistamiento · {source}': 'New sighting · {source}',
  '{confidence}% de confianza · se suma al ticket {id}': '{confidence}% confidence · added to ticket {id}',
  'Pasada sin volver a detectar · {id}': 'Pass without new detection · {id}',
  'Queda como posiblemente resuelta': 'Left as possibly resolved',

  // Landing
  'Urbis, inicio': 'Urbis, home',
  'Menú': 'Menu',
  'Navegación principal': 'Main navigation',
  'Cómo funciona': 'How it works',
  'Prototipo': 'Prototype',
  'Documentación': 'Documentation',
  'Lienzos': 'Canvases',
  'Abrir mapa': 'Open map',
  'Abrir mapa completo': 'Open full map',
  'Detección urbana': 'Urban detection',
  'desde el patrullaje': 'from the patrol',
  'Visión por computadora para detectar incidencias en la calle y avisar a quien puede atenderlas.': 'Computer vision that detects street incidents and alerts whoever can address them.',
  'Ver el sistema': 'See the system',
  'Pausar video': 'Pause video',
  'Reproducir video': 'Play video',
  'Del patrullaje a la acción': 'From patrol to action',
  'Cada recorrido deja evidencia': 'Every route leaves evidence',
  'Con los recorridos que el municipio ya realiza, Urbis reúne detecciones en un mapa que permite revisar qué pasó y decidir cómo actuar.': 'Using the routes the city already drives, Urbis gathers detections on a map to review what happened and decide how to act.',
  'Detectar': 'Detect',
  'La cámara registra incidencias como baches, ramas caídas y contenedores rebalsados.': 'The camera records incidents such as potholes, fallen branches and overflowing containers.',
  'Ubicar': 'Locate',
  'El mapa reúne evidencia, ubicación y avistamientos en el ticket de cada incidencia.': "The map gathers evidence, location and sightings in each incident's ticket.",
  'Derivar': 'Hand off',
  'La auditoría del ticket muestra qué sistema o agente gestionó el caso y a qué área se derivó.': 'The ticket audit shows which system or agent handled the case and which area it was handed to.',
  'Video de presentación de Urbis': 'Urbis presentation video',
  'Tu navegador no puede reproducir este video.': "Your browser can't play this video.",
  'Así llevamos a cabo el proceso': 'This is how we ran the process',
  'Dieciséis lienzos y {decisiones} decisiones.': 'Sixteen canvases and {decisiones} decisions.',
  'lienzos de trabajo': 'working canvases',
  '{oficiales} oficiales · {agregados} agregados': '{oficiales} official · {agregados} added',
  'decisiones registradas': 'decisions logged',
  '{core} core · {producto} producto': '{core} core · {producto} product',
  '{detalle} detalle · {pitch} pitch': '{detalle} detail · {pitch} pitch',
  'Lienzos · Mesa 24': 'Canvases · Mesa 24',
  'El sistema de Urbis': 'The Urbis system',
  'Explorá las detecciones en el mapa y abrí un ticket para ver qué se detectó, a quién le corresponde y cómo se gestionó el caso.': 'Explore detections on the map and open a ticket to see what was detected, who it belongs to and how the case was handled.',
  'Cargando mapa…': 'Loading map…',

  // App: barra, filtros y simulación
  'Ocultar filtros': 'Hide filters',
  'Filtros': 'Filters',
  'Monitoreo urbano': 'Urban monitoring',
  'Simulación de patrullaje': 'Patrol simulation',
  'Mapa urbano': 'Urban map',
  'Controles de la simulación': 'Simulation controls',
  'Completa': 'Complete',
  'Pausa': 'Pause',
  'Seguir': 'Continue',
  'Iniciar': 'Start',
  'Velocidad de simulación': 'Simulation speed',
  'Reiniciar': 'Reset',
  'Hora simulada': 'Simulated time',
  'No hay incidencias con estos filtros.': 'No incidents match these filters.',
  '{count} vehículos que ya circulan por {city}, cada uno con una cámara de {range} m de rango.': '{count} vehicles already driving through {city}, each with a {range} m range camera.',
  'Iniciar recorrido': 'Start route',
  'Leyenda de flota': 'Fleet legend',
  'Rango de cámara {range} m': 'Camera range {range} m',
  'Leyenda de zonas de calor': 'Heat zone legend',
  'Observada, sin tickets activos': 'Observed, no active tickets',
  'Menor concentración': 'Lower concentration',
  'Mayor concentración de incidencias': 'Higher incident concentration',

  // Mapa
  'Mapa de {city}': 'Map of {city}',
  'Ver toda Córdoba': 'View all of Córdoba',
  'Cartografía base no disponible.': 'Base map unavailable.',

  // Impacto
  'Impacto · {city}': 'Impact · {city}',
  'Mismo recorrido,': 'Same route,',
  'más sustentabilidad': 'more sustainability',
  'El combustible que la flota ya consume para patrullar ahora también detecta lo que la ciudad necesita.': 'The fuel the fleet already burns on patrol now also detects what the city needs.',
  'CO₂ por año que ahora también detecta': 'CO₂ per year now also detected',
  'Litros por año con doble uso': 'Liters per year in dual use',
  'Litros extra para detectar': 'Extra liters to detect',
  'Vehículos nuevos': 'New vehicles',
  'Estimado: {flota} móviles de la Guardia Urbana × {litros} L por día × {co2} kg de CO₂ por litro. Sin dato oficial de consumo.': 'Estimate: {flota} Guardia Urbana vehicles × {litros} L per day × {co2} kg of CO₂ per liter. No official consumption data.',
  'Cada kilómetro rinde dos veces': 'Every kilometer works twice',
  'Mismo combustible y mismas emisiones: Urbis no suma recorridos, le da un segundo uso a los que ya existen.': 'Same fuel and same emissions: Urbis adds no routes, it gives a second use to the ones that already exist.',
  'Hoy': 'Today',
  'Con Urbis': 'With Urbis',
  'Seguridad': 'Security',
  'Mantenimiento urbano': 'Urban maintenance',
  '1 uso': '1 use',
  '2 usos': '2 uses',
  'Incidencias por tipo · {count}': 'Incidents by type · {count}',
  'Tickets simulados en Córdoba.': 'Simulated tickets in Córdoba.',
  'Aviso directo por área responsable': 'Direct notice by responsible area',
  'Cada ticket llega al área que lo resuelve, sin pasar por una mesa central.': 'Each ticket reaches the area that resolves it, without going through a central desk.',
  'Gravedad de las incidencias': 'Incident severity',
  '{label}: {value} tickets ({pct} %)': '{label}: {value} tickets ({pct}%)',
  '{label} · {pct} %': '{label} · {pct}%',
  'Fuentes de detección': 'Detection sources',
  'Avistamientos simulados. Fuentes contempladas: flota municipal, móviles policiales y Cordobeses en Alerta.': 'Simulated sightings. Sources included: municipal fleet, police vehicles and Cordobeses en Alerta.',
  'avistamientos': 'sightings',
  '{label}: {value} {unit} ({pct} %)': '{label}: {value} {unit} ({pct}%)',
  'Datos simulados del prototipo · cifras de sustentabilidad estimadas': 'Simulated prototype data · estimated sustainability figures',
  'tickets': 'tickets',

  // Consola de operaciones
  'Incidencias': 'Incidents',
  'Patrullaje en curso': 'Patrol in progress',
  'Datos simulados': 'Simulated data',
  'Ningún dato de esta pantalla proviene de un equipo real.': 'No data on this screen comes from real equipment.',
  'Capas': 'Layers',
  'Qué se dibuja sobre el mapa': 'What is drawn on the map',
  'Zonas de calor': 'Heat zones',
  'Móviles': 'Vehicles',
  'En Flota los móviles quedan siempre visibles.': 'In Fleet, vehicles stay visible.',
  'Panel de trabajo': 'Work panel',
  'Leyenda': 'Legend',
  'Zonas': 'Zones',
  'Ver el mapa': 'Show the map',
  'Ver la lista ({count})': 'Show the list ({count})',

  // Franja operativa
  'Activas': 'Open',
  'Alta o extrema': 'High or extreme',
  'Posibles resueltas': 'Possibly resolved',
  'Confirmadas': 'Confirmed',
  'Zona con más activas': 'Zone with most open',
  'Ver solo estas en el mapa': 'Show only these on the map',
  'Quitar el filtro': 'Clear this filter',
  'Encuadrar esta zona': 'Frame this zone',
  'Detecciones': 'Detections',
  'Rango de cámara': 'Camera range',

  // Búsqueda, filtros y listas
  'Buscar por calle, tipo, área o ticket': 'Search by street, type, area or ticket',
  'Buscar móvil o flota': 'Search vehicle or fleet',
  'Borrar la búsqueda': 'Clear the search',
  'Limpiar': 'Clear',
  'Ninguna incidencia coincide': 'No incident matches',
  'Probá con otro texto o sacá alguno de los filtros de arriba.': 'Try another search or remove one of the filters above.',
  'Ningún móvil coincide': 'No vehicle matches',
  'Probá con otro texto o cambiá la flota.': 'Try another search or change the fleet.',
  'Todavía no hay detecciones': 'No detections yet',
  'Iniciá el recorrido: las incidencias aparecen cuando un móvil pasa cerca.': 'Start the run: incidents appear when a vehicle drives past.',
  'Volver a la lista': 'Back to the list',
  'Gravedad {level}': '{level} severity',
  '{street} al {number}, entre {first} y {second}': '{street} {number} block, between {first} and {second}',
  'Coordenadas': 'Coordinates',

  // Ficha del móvil
  'Detalle del móvil {id}': 'Vehicle {id} details',
  'Cámara de {range} m': '{range} m camera',
  'Posición simulada': 'Simulated position',
  'Recorrido': 'Distance covered',
  'Incidencias detectadas': 'Incidents detected',
  'Enlace de datos': 'Data link',
  'Simulado · sin equipo real conectado': 'Simulated · no real equipment connected',
  'Última detección': 'Last detection',
  'Lo que detectó en este recorrido': 'What it detected on this run',
  'Todavía no detectó nada en el tramo recorrido.': 'Nothing detected yet on the stretch covered.',
  '{done} de {total}': '{done} of {total}',
  '{done} de {total} incidencias': '{done} of {total} incidents',

  // Estados operativos de la simulación (llegan desde phaseLabel, no como literal)
  'Sin iniciar': 'Not started',
  'En recorrido': 'On patrol',
  'Detenido': 'Stopped',

  // Controles del mapa
  'Las incidencias y los móviles del mapa se recorren con el teclado en la lista del panel de trabajo.':
    'Map incidents and vehicles can be reached with the keyboard from the list in the work panel.',
  'Acercar': 'Zoom in',
  'Alejar': 'Zoom out',
}
