// Lecturas operativas de la consola. Todo sale del mock que ya usa el prototipo
// (tickets-mock.json y fleet-routes.json): acá no se inventa ni un dato ni un estado.
import { clock, detections, positionAt, vehicles, type Vehicle } from '../fleet'
import { city, status, type Position, type Ticket } from '../tickets'
import type { Translate } from '../i18n'

export const severityOrder = ['Extrema', 'Alta', 'Media', 'Baja'] as const
const severityRank: Record<string, number> = { Extrema: 0, Alta: 1, Media: 2, Baja: 3 }
const statusRank: Record<string, number> = {
  'Detectada': 0, 'Área avisada': 1, 'Posiblemente resuelta': 2, 'Resolución confirmada': 3,
}

export const ACTIVE_STATUSES = ['Detectada', 'Área avisada']
export const isActive = (ticket: Ticket) => ACTIVE_STATUSES.includes(status(ticket))
export const CRITICAL_LEVELS = ['Alta', 'Extrema']
export const isCritical = (ticket: Ticket) => CRITICAL_LEVELS.includes(ticket.level)

/** Dónde pasa, en palabras. La coordenada queda para la ficha: en una lista no orienta a nadie. */
export function whereLabel(ticket: Ticket, t: Translate) {
  const reference = ticket.streetReference
  if (reference) return t('{street} al {number}, entre {first} y {second}', {
    street: reference.street, number: reference.number, first: reference.between[0], second: reference.between[1],
  })
  if (ticket.address) return t(ticket.address)
  // El mock solo trae barrio en la mayoría de los tickets; cuando ni eso hay, la coordenada es lo único cierto.
  if (ticket.place && ticket.place !== city) return t(ticket.place)
  return `${ticket.position[1].toFixed(5)}, ${ticket.position[0].toFixed(5)}`
}

/** Última hora registrada del ticket: la observación o el aviso más reciente. */
export function lastSeen(ticket: Ticket) {
  return ticket.activity.reduce((latest, entry) => (entry.time > latest ? entry.time : latest), '')
}

export function sightings(ticket: Ticket) {
  return ticket.activity.filter(entry => entry.kind === 'sighting').length
}

/** Orden operativo: primero lo que sigue abierto, dentro de eso lo más grave y lo más reciente. */
export function byPriority(a: Ticket, b: Ticket) {
  const open = (statusRank[status(a)] ?? 9) - (statusRank[status(b)] ?? 9)
  if (open) return open
  const severity = (severityRank[a.level] ?? 9) - (severityRank[b.level] ?? 9)
  if (severity) return severity
  return lastSeen(b).localeCompare(lastSeen(a))
}

/** Texto libre contra id, tipo, barrio, dirección y área. */
export function matches(ticket: Ticket, query: string) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const hay = [ticket.id, ticket.type, ticket.place, ticket.address ?? '', ticket.area, ticket.level]
  return hay.some(value => value.toLowerCase().includes(needle))
}

export function countByStatus(tickets: Ticket[]) {
  const counts: Record<string, number> = {}
  for (const ticket of tickets) counts[status(ticket)] = (counts[status(ticket)] ?? 0) + 1
  return counts
}

/** Barrios ordenados por cantidad de incidencias todavía abiertas. */
export function hottestZones(tickets: Ticket[], top = 5) {
  const counts = new Map<string, number>()
  for (const ticket of tickets) {
    // «Córdoba» es el cajón del mock para lo que no tiene barrio: no es una zona que se pueda recorrer.
    if (!isActive(ticket) || ticket.place === city) continue
    counts.set(ticket.place, (counts.get(ticket.place) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, top).map(([place, count]) => ({ place, count }))
}

/** Centro aproximado de un barrio: promedio de las incidencias que tiene. Sirve para encuadrar el mapa. */
export function zoneCenter(tickets: Ticket[], place: string): Position | undefined {
  const inZone = tickets.filter(ticket => ticket.place === place)
  if (!inZone.length) return undefined
  const sum = inZone.reduce((acc, t) => [acc[0] + t.position[0], acc[1] + t.position[1]], [0, 0])
  return [sum[0] / inZone.length, sum[1] / inZone.length]
}

/* ---------------------------------------------------------------- Flota */

export type FleetPhase = 'sin-iniciar' | 'en-recorrido' | 'en-pausa'
/** Estados operativos reales de la simulación. No se simula una desconexión que el mock no tiene. */
export const phaseLabel: Record<FleetPhase, string> = {
  'sin-iniciar': 'Sin iniciar',
  'en-recorrido': 'En recorrido',
  'en-pausa': 'Detenido',
}

export type VehicleReading = {
  vehicle: Vehicle
  position: Position
  phase: FleetPhase
  detected: number      // incidencias que ya detectó en lo que va del recorrido
  assigned: number      // incidencias que detecta en el recorrido completo
  lastTime?: string     // hora simulada de su última detección
  meters: number        // metros recorridos en la simulación
}

const assignedByVehicle = detections.reduce<Record<string, typeof detections>>((acc, detection) => {
  (acc[detection.vehicle] ??= []).push(detection)
  return acc
}, {})

export function readFleet(meters: number, phase: FleetPhase): VehicleReading[] {
  return vehicles.map(vehicle => {
    const mine = assignedByVehicle[vehicle.id] ?? []
    const done = mine.filter(detection => detection.at <= meters)
    return {
      vehicle,
      position: positionAt(vehicle, meters),
      phase,
      detected: done.length,
      assigned: mine.length,
      lastTime: done.length ? clock(done[done.length - 1].at) : undefined,
      meters,
    }
  })
}

export const totalVehicles = vehicles.length
