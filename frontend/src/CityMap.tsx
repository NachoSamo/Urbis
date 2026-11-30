import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import maplibre, { type GeoJSONSource, type MapLayerMouseEvent, type Map as MapInstance } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Feature, FeatureCollection, Point } from 'geojson'
import { BASE_SPEED_MPS, carHeadings, carIcon, carIconId, carPitches, detections, fleetColors, endMeters, fleetFeatures, rangeRadius } from './fleet'
import { attentionZones, center, city, levels, status, type Position, type Ticket } from './tickets'
import { useLanguage } from './i18n'
import { Icon } from './console/Icon'
import { whereLabel } from './console/ops'

export type FleetControl = {
  meters: MutableRefObject<number>
  playing: boolean
  speed: number
  version: number
  onProgress: (meters: number) => void
}

export type MapFocus = { center: Position; zoom: number; at: number }

type Props = {
  tickets: Ticket[]
  heatTickets: Ticket[]
  selected?: Ticket
  hoveredId?: string
  onSelect: (id?: string) => void
  onHover?: (id?: string) => void
  onSelectVehicle?: (id: string) => void
  embedded?: boolean
  fleet: FleetControl
  showIncidents: boolean
  showHeat: boolean
  showVehicles: boolean
  focus?: MapFocus
}

const BEARING = -22
const PITCH = 60
const fleetLayers = ['fleet-range', 'fleet-dot']
const incidentLayers = ['incident-cluster', 'incident-cluster-count', 'incident-point', 'incident-selected']
// El anillo del punto codifica el estado: así el mapa no depende solo del color de gravedad.
const statusRing: Record<string, string> = {
  'Detectada': '#11191c',
  'Área avisada': '#dff691',
  'Posiblemente resuelta': '#7f9193',
  'Resolución confirmada': '#428571',
}

function incidentFeatures(tickets: Ticket[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: tickets.map((ticket): Feature<Point> => ({
      type: 'Feature',
      id: ticket.id,
      properties: {
        id: ticket.id,
        color: levels[ticket.level] ?? '#a5b3a9',
        ring: statusRing[status(ticket)] ?? '#11191c',
        open: ['Detectada', 'Área avisada'].includes(status(ticket)) ? 1 : 0,
      },
      geometry: { type: 'Point', coordinates: ticket.position },
    })),
  }
}

const empty: FeatureCollection = { type: 'FeatureCollection', features: [] }
const instant = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function CityMap({
  tickets, heatTickets, selected, hoveredId, onSelect, onHover, onSelectVehicle,
  embedded = false, fleet, showIncidents, showHeat, showVehicles, focus,
}: Props) {
  const { t } = useLanguage()
  const overviewZoom = embedded ? 13.25 : 11.85
  const host = useRef<HTMLDivElement>(null)
  const instance = useRef<MapInstance | null>(null)
  const carsLoaded = useRef(false)
  const [ready, setReady] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [tip, setTip] = useState<{ ticket: Ticket; x: number; y: number }>()
  const byId = useMemo(() => new Map(tickets.map(ticket => [ticket.id, ticket])), [tickets])
  // El bucle de animación lee el índice por referencia: así una detección nueva no reinicia el rAF.
  const byIdRef = useRef(byId)
  byIdRef.current = byId

  /* ------------------------------------------------------------ montaje */
  useEffect(() => {
    if (!host.current) return
    let map: MapInstance
    try {
      map = new maplibre.Map({
        container: host.current,
        style: 'https://tiles.openfreemap.org/styles/dark',
        center, zoom: overviewZoom, pitch: PITCH, bearing: BEARING,
        cooperativeGestures: embedded,
        // MapLibre rotula sus propios controles en inglés: acá van en el idioma del producto.
        locale: {
          'CooperativeGesturesHandler.WindowsHelpText': 'Mantené Ctrl mientras hacés scroll para acercar el mapa',
          'CooperativeGesturesHandler.MacHelpText': 'Mantené ⌘ mientras hacés scroll para acercar el mapa',
          'CooperativeGesturesHandler.MobileHelpText': 'Usá dos dedos para mover el mapa',
          'Map.Title': 'Mapa',
          'AttributionControl.ToggleAttribution': 'Ver atribución',
          'AttributionControl.MapFeedback': 'Comentarios sobre el mapa',
        },
      })
    } catch {
      setFallback(true)
      return
    }
    instance.current = map
    let readyStyle = false
    const timeout = window.setTimeout(() => {
      if (readyStyle) return
      setFallback(true)
      map.setStyle({ version: 8, sources: {}, layers: [{ id: 'base', type: 'background', paint: { 'background-color': '#000' } }] })
    }, 5000)

    map.on('style.load', () => {
      readyStyle = true
      window.clearTimeout(timeout)
      const layers = map.getStyle().layers
      for (const layer of layers) {
        if (layer.type === 'background') map.setPaintProperty(layer.id, 'background-color', '#000')
      }
      const firstSymbol = layers.find(layer => layer.type === 'symbol')
      const firstLabel = firstSymbol?.id
      // La fuente sale del estilo base: el conteo de los grupos nunca cae en una fuente inexistente.
      const glyphFont = (firstSymbol?.layout as { 'text-font'?: string[] } | undefined)?.['text-font'] ?? ['Noto Sans Regular']

      map.addSource('attention', { type: 'geojson', data: attentionZones([]) })
      map.addLayer({
        id: 'attention', type: 'fill', source: 'attention',
        filter: ['==', ['get', 'observed'], true],
        paint: {
          'fill-color': ['step', ['number', ['get', 'weight'], 0], '#519985', 1, '#b38046', 5, '#c65c56', 12, '#df6358'],
          'fill-opacity': 0.3,
        },
      }, firstLabel)

      const vector = Object.entries(map.getStyle().sources).find(([, source]) => source.type === 'vector')?.[0]
      if (vector) {
        map.addLayer({
          id: 'city-buildings', type: 'fill-extrusion', source: vector, 'source-layer': 'building',
          minzoom: 13,
          paint: {
            'fill-extrusion-color': '#20292c',
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 7],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.75,
          },
        }, firstLabel)
      }

      /* Incidencias: una sola fuente agrupada. Con 194 puntos el mapa se lee también sin zoom. */
      map.addSource('incidents', { type: 'geojson', data: empty, cluster: true, clusterRadius: 46, clusterMaxZoom: 14 })
      map.addLayer({
        id: 'incident-cluster', type: 'circle', source: 'incidents', filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#121c20',
          'circle-opacity': 0.92,
          'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 2, 15, 12, 21, 40, 29],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#dff691',
          'circle-stroke-opacity': 0.75,
        },
      })
      map.addLayer({
        id: 'incident-cluster-count', type: 'symbol', source: 'incidents', filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': glyphFont, 'text-size': 13, 'text-allow-overlap': true },
        paint: { 'text-color': '#eaf0f0' },
      })
      map.addSource('selected', { type: 'geojson', data: empty })
      map.addLayer({
        id: 'incident-selected', type: 'circle', source: 'selected',
        paint: {
          'circle-radius': 16, 'circle-color': '#dff691', 'circle-opacity': 0.14,
          'circle-stroke-width': 1.5, 'circle-stroke-color': '#dff691',
        },
      })
      map.addLayer({
        id: 'incident-point', type: 'circle', source: 'incidents', filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': ['get', 'color'],
          // Las cerradas quedan huecas: el estado no se lee solo por el color.
          'circle-opacity': ['case', ['==', ['get', 'open'], 1], 0.95, 0.18],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 5.5, 15, 8, 18, 11],
          'circle-stroke-width': 2,
          'circle-stroke-color': ['get', 'ring'],
        },
      })

      /* Flota */
      map.addSource('pulse', { type: 'geojson', data: empty })
      map.addLayer({
        id: 'fleet-pulse', type: 'circle', source: 'pulse',
        paint: {
          'circle-color': 'rgba(0,0,0,0)',
          'circle-radius': ['+', 8, ['*', 26, ['get', 'pulse']]],
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 2,
          'circle-stroke-opacity': ['-', 1, ['get', 'pulse']],
        },
      })
      map.addSource('fleet', { type: 'geojson', data: empty })
      map.addLayer({
        id: 'fleet-range', type: 'circle', source: 'fleet', layout: { visibility: 'none' },
        paint: {
          'circle-color': ['get', 'color'], 'circle-opacity': 0.14,
          'circle-radius': rangeRadius as never, 'circle-pitch-alignment': 'map',
          'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 1, 'circle-stroke-opacity': 0.45,
        },
      })
      map.addLayer({
        id: 'fleet-dot', type: 'symbol', source: 'fleet',
        layout: {
          visibility: 'none', 'icon-image': ['get', 'icon'], 'icon-size': 1.5525,
          'icon-rotation-alignment': 'viewport', 'icon-pitch-alignment': 'viewport',
          'icon-allow-overlap': true, 'icon-ignore-placement': true,
        },
      })
      setReady(true)
    })

    const observer = new ResizeObserver(() => map.resize())
    observer.observe(host.current)
    return () => {
      window.clearTimeout(timeout)
      observer.disconnect()
      map.remove()
      instance.current = null
      carsLoaded.current = false
    }
  }, [embedded, overviewZoom])

  /* ------------------------------------------------------- datos y capas */
  useEffect(() => {
    const map = instance.current
    if (!ready || !map) return
    map.getSource<GeoJSONSource>('incidents')?.setData(incidentFeatures(tickets))
  }, [ready, tickets])

  useEffect(() => {
    const map = instance.current
    if (!ready || !map) return
    map.getSource<GeoJSONSource>('attention')?.setData(attentionZones(heatTickets))
  }, [ready, heatTickets])

  useEffect(() => {
    const map = instance.current
    if (!ready || !map) return
    for (const id of incidentLayers) map.setLayoutProperty(id, 'visibility', showIncidents ? 'visible' : 'none')
  }, [ready, showIncidents])

  useEffect(() => {
    const map = instance.current
    if (!ready || !map) return
    map.setLayoutProperty('attention', 'visibility', showHeat ? 'visible' : 'none')
  }, [ready, showHeat])

  useEffect(() => {
    const map = instance.current
    if (!ready || !map) return
    if (showVehicles && !carsLoaded.current) {
      // Los sprites del auto se generan recién cuando la capa se enciende por primera vez.
      for (const [name, color] of Object.entries(fleetColors)) {
        for (const pitch of carPitches) {
          for (let heading = 0; heading < carHeadings; heading++) {
            const id = carIconId(name, pitch, heading)
            if (!map.hasImage(id)) map.addImage(id, carIcon(color, pitch, heading), { pixelRatio: 2 })
          }
        }
      }
      carsLoaded.current = true
    }
    for (const id of fleetLayers) map.setLayoutProperty(id, 'visibility', showVehicles ? 'visible' : 'none')
  }, [ready, showVehicles])

  /* ------------------------------------------------- animación de la flota */
  const { meters, playing, speed, version, onProgress } = fleet
  useEffect(() => {
    const map = instance.current
    if (!ready || !map || !showVehicles) return
    const drawVehicles = () => {
      map.getSource<GeoJSONSource>('fleet')?.setData(fleetFeatures(meters.current, map.getBearing(), map.getPitch()))
    }
    drawVehicles()
    if (!playing) {
      map.getSource<GeoJSONSource>('pulse')?.setData(empty)
      map.on('move', drawVehicles)
      return () => { map.off('move', drawVehicles) }
    }
    // Onda al detectar: dura ~1,2 s reales a cualquier velocidad, así el hallazgo se ve.
    const pulseMeters = BASE_SPEED_MPS * speed * 1.2
    const drawPulse = () => {
      const features: Feature<Point>[] = []
      for (let index = detections.length - 1; index >= 0; index--) {
        const detection = detections[index]
        const age = meters.current - detection.at
        if (age < 0) continue
        if (age > pulseMeters) break
        const ticket = byIdRef.current.get(detection.ticketId)
        if (!ticket) continue
        features.push({
          type: 'Feature',
          properties: { pulse: age / pulseMeters, color: levels[ticket.level] ?? '#a5b3a9' },
          geometry: { type: 'Point', coordinates: ticket.position },
        })
      }
      map.getSource<GeoJSONSource>('pulse')?.setData({ type: 'FeatureCollection', features })
    }
    let frame = 0
    let last = performance.now(), reported = last
    const tick = (now: number) => {
      meters.current = Math.min(endMeters, meters.current + (now - last) / 1000 * BASE_SPEED_MPS * speed)
      last = now
      drawVehicles()
      drawPulse()
      const done = meters.current >= endMeters
      if (done || now - reported > 200) { reported = now; onProgress(meters.current) }
      if (!done) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      onProgress(meters.current)
      if (instance.current === map) map.getSource<GeoJSONSource>('pulse')?.setData(empty)
    }
  }, [ready, showVehicles, playing, speed, version, meters, onProgress])

  /* ------------------------------------------------------- interacciones */
  useEffect(() => {
    const map = instance.current
    if (!ready || !map) return

    const pickPoint = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id
      if (typeof id === 'string') onSelect(id)
    }
    const expandCluster = (event: MapLayerMouseEvent) => {
      const feature = event.features?.[0]
      const clusterId = feature?.properties?.cluster_id
      if (clusterId === undefined || !feature) return
      void map.getSource<GeoJSONSource>('incidents')?.getClusterExpansionZoom(clusterId).then(zoom => {
        map.easeTo({
          center: (feature.geometry as Point).coordinates as [number, number],
          zoom, pitch: PITCH, bearing: BEARING, duration: instant() ? 0 : 500,
        })
      })
    }
    const hoverPoint = (event: MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = 'pointer'
      const id = event.features?.[0]?.properties?.id
      const ticket = typeof id === 'string' ? byId.get(id) : undefined
      if (ticket) {
        setTip({ ticket, x: event.point.x, y: event.point.y })
        onHover?.(ticket.id)
      }
    }
    const leavePoint = () => {
      map.getCanvas().style.cursor = ''
      setTip(undefined)
      onHover?.(undefined)
    }
    const pointer = () => { map.getCanvas().style.cursor = 'pointer' }
    const reset = () => { map.getCanvas().style.cursor = '' }

    const focusZone = (event: MapLayerMouseEvent) => {
      const above = map.queryRenderedFeatures(event.point, { layers: incidentLayers.filter(id => map.getLayer(id)) })
      if (above.length) return
      const geometry = event.features?.[0]?.geometry
      if (geometry?.type !== 'Polygon') return
      const bounds = geometry.coordinates[0].reduce(
        (area, point) => area.extend([point[0], point[1]]), new maplibre.LngLatBounds(),
      )
      onSelect(undefined)
      map.fitBounds(bounds, {
        padding: { top: 90, right: 40, bottom: 60, left: 40 },
        maxZoom: 15, pitch: PITCH, bearing: BEARING, duration: instant() ? 0 : 650,
      })
    }

    map.on('click', 'incident-point', pickPoint)
    map.on('click', 'incident-cluster', expandCluster)
    map.on('mousemove', 'incident-point', hoverPoint)
    map.on('mouseleave', 'incident-point', leavePoint)
    map.on('mouseenter', 'incident-cluster', pointer)
    map.on('mouseleave', 'incident-cluster', reset)
    map.on('click', 'attention', focusZone)
    map.on('mouseenter', 'attention', pointer)
    map.on('mouseleave', 'attention', reset)
    return () => {
      map.off('click', 'incident-point', pickPoint)
      map.off('click', 'incident-cluster', expandCluster)
      map.off('mousemove', 'incident-point', hoverPoint)
      map.off('mouseleave', 'incident-point', leavePoint)
      map.off('mouseenter', 'incident-cluster', pointer)
      map.off('mouseleave', 'incident-cluster', reset)
      map.off('click', 'attention', focusZone)
      map.off('mouseenter', 'attention', pointer)
      map.off('mouseleave', 'attention', reset)
    }
  }, [ready, onSelect, onHover, byId])

  // Clic sobre un móvil: abre su ficha en el panel.
  useEffect(() => {
    const map = instance.current
    if (!ready || !map || !showVehicles || !onSelectVehicle) return
    const pick = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id
      if (typeof id === 'string') onSelectVehicle(id)
    }
    const pointer = () => { map.getCanvas().style.cursor = 'pointer' }
    const reset = () => { map.getCanvas().style.cursor = '' }
    map.on('click', 'fleet-dot', pick)
    map.on('mouseenter', 'fleet-dot', pointer)
    map.on('mouseleave', 'fleet-dot', reset)
    return () => {
      map.off('click', 'fleet-dot', pick)
      map.off('mouseenter', 'fleet-dot', pointer)
      map.off('mouseleave', 'fleet-dot', reset)
    }
  }, [ready, showVehicles, onSelectVehicle])

  /* ------------------------------------------------------- foco y selección */
  const marked = selected ?? (hoveredId ? byId.get(hoveredId) : undefined)
  useEffect(() => {
    const map = instance.current
    if (!ready || !map) return
    map.getSource<GeoJSONSource>('selected')?.setData(marked
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: marked.position } }] }
      : empty)
  }, [ready, marked])

  const selectedId = selected?.id
  const [lon, lat] = selected?.position ?? []
  useEffect(() => {
    const map = instance.current
    if (!ready || !map || lon === undefined || lat === undefined) return
    map.easeTo({ center: [lon, lat], zoom: 15.5, pitch: PITCH, bearing: BEARING, duration: instant() ? 0 : 650 })
  }, [ready, selectedId, lon, lat])

  useEffect(() => {
    const map = instance.current
    if (!ready || !map || !focus) return
    map.easeTo({ center: focus.center, zoom: focus.zoom, pitch: PITCH, bearing: BEARING, duration: instant() ? 0 : 650 })
  }, [ready, focus])

  const showOverview = useCallback(() => {
    onSelect(undefined)
    instance.current?.easeTo({ center, zoom: overviewZoom, pitch: PITCH, bearing: BEARING, padding: 0, duration: instant() ? 0 : 650 })
  }, [onSelect, overviewZoom])

  function zoomBy(delta: number) {
    const map = instance.current
    if (!map) return
    map.easeTo({ zoom: map.getZoom() + delta, duration: instant() ? 0 : 220 })
  }

  return <>
    <div ref={host} className="map-host" aria-label={t('Mapa de {city}', { city })} aria-describedby="map-help" />
    {/* El mapa es un lienzo: lo mismo que dibuja se recorre con el teclado en la lista del panel. */}
    <p id="map-help" className="sr-only">{t('Las incidencias y los móviles del mapa se recorren con el teclado en la lista del panel de trabajo.')}</p>
    {tip && <div className="map-tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true">
      <strong>{t(tip.ticket.type)}</strong>
      <span>{whereLabel(tip.ticket, t)}</span>
      <span className="map-tip-status">{t(status(tip.ticket))} · {t(tip.ticket.level)}</span>
    </div>}
    {ready && <div className="map-controls">
      <button type="button" className="map-reset" onClick={showOverview}>{t('Ver toda Córdoba')}</button>
      <div className="map-zoom">
        <button type="button" aria-label={t('Acercar')} onClick={() => zoomBy(1)}>+</button>
        <button type="button" aria-label={t('Alejar')} onClick={() => zoomBy(-1)}>−</button>
      </div>
    </div>}
    {fallback && <p className="map-warning" role="status"><Icon name="info" size={16} />{t('Cartografía base no disponible.')}</p>}
  </>
}
