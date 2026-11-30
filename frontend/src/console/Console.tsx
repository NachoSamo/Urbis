import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { CityMap, type FleetControl, type MapFocus } from '../CityMap'
import { clock, detectedUntil, detections, endMeters, fleetColors, rangeMeters, totalDetections, vehicles } from '../fleet'
import { automaticNotice, city, date, replay, status, statuses, tickets as allTickets, type Ticket } from '../tickets'
import { LanguageToggle, useLanguage, type Translate } from '../i18n'
import { Icon } from './Icon'
import { Empty, Search, Select } from './bits'
import { IncidentDetail, IncidentList } from './IncidentPanel'
import { FleetList, VehicleDetail } from './FleetPanel'
import { FleetControls, Metric, StatusMetric, ZoneMetric } from './OpsBar'
import {
  byPriority, countByStatus, hottestZones, isActive, isCritical, matches,
  phaseLabel, readFleet, severityOrder, totalVehicles, zoneCenter, type FleetPhase,
} from './ops'

const types = [...new Set(allTickets.map(ticket => ticket.type))]
const areas = [...new Set(allTickets.map(ticket => ticket.area))]
const fleetNames = Object.keys(fleetColors)
const replayDelays = [4000, 12000, 55000]
const emptyTickets: Ticket[] = []

export type ConsoleView = 'mapa' | 'flota'

function replayToast(step: number, ticket: Ticket | undefined, t: Translate) {
  if (!ticket) return
  const entry = replay.activity[step - 2]
  if (step === 1) return {
    title: t('Nueva detección · {type}', { type: t(ticket.type) }),
    detail: t('{where} → aviso automático a {area}', { where: t(ticket.address ?? ticket.place), area: t(ticket.area) }),
  }
  if (entry?.kind === 'sighting') return {
    title: t('Nuevo avistamiento · {source}', { source: t(entry.source) }),
    detail: t('{confidence}% de confianza · se suma al ticket {id}', { confidence: entry.confidence, id: ticket.id }),
  }
  if (entry?.kind === 'clear') return {
    title: t('Pasada sin volver a detectar · {id}', { id: ticket.id }),
    detail: t('Queda como posiblemente resuelta'),
  }
}

export function Console({ view, demo = false, embedded = false }: { view: ConsoleView; demo?: boolean; embedded?: boolean }) {
  const { t } = useLanguage()
  const fleetView = view === 'flota'
  const filtersId = useId()
  const layersId = useId()
  const panelId = useId()

  /* -------------------------------------------------- simulación en vivo */
  const [step, setStep] = useState(demo ? 1 : 0)
  useEffect(() => {
    if (fleetView) return
    const timers = replayDelays.map((delay, index) => window.setTimeout(() => setStep(index + 1), delay))
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [fleetView])

  const liveTickets = useMemo(() => allTickets
    .filter(ticket => step > 0 || ticket.id !== replay.ticketId)
    .map(ticket => ticket.id === replay.ticketId
      ? { ...ticket, activity: [...ticket.activity, ...replay.activity.slice(0, step - 1)] }
      : ticket)
    .map(automaticNotice), [step])

  /* ------------------------------------------------------------- flota */
  const fleetMeters = useRef(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(60)
  const [version, setVersion] = useState(0)
  const [progress, setProgress] = useState(0)
  const onProgress = useCallback((meters: number) => {
    setProgress(meters)
    if (meters >= endMeters) setPlaying(false)
  }, [])
  const detectedCount = detectedUntil(progress)
  const runComplete = detectedCount === totalDetections
  const phase: FleetPhase = playing ? 'en-recorrido' : progress ? 'en-pausa' : 'sin-iniciar'
  const fleet: FleetControl = { meters: fleetMeters, playing, speed, version, onProgress }

  const fleetTickets = useMemo(() => {
    const detected = new Set(detections.slice(0, detectedCount).map(detection => detection.ticketId))
    return liveTickets.filter(ticket => detected.has(ticket.id))
  }, [liveTickets, detectedCount])

  /* ------------------------------------------------------------ filtros */
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [area, setArea] = useState('')
  const [state, setState] = useState('')
  const [level, setLevel] = useState('')
  const [onlyCritical, setOnlyCritical] = useState(false)
  const [fleetName, setFleetName] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterCount = [type, area, state, level].filter(Boolean).length + (onlyCritical ? 1 : 0)
  const clearFilters = () => { setType(''); setArea(''); setState(''); setLevel(''); setOnlyCritical(false); setQuery('') }

  const source = fleetView ? fleetTickets : liveTickets
  const visible = useMemo(() => source.filter(ticket =>
    (!type || ticket.type === type) &&
    (!area || ticket.area === area) &&
    (!state || status(ticket) === state) &&
    (!level || ticket.level === level) &&
    (!onlyCritical || isCritical(ticket)) &&
    matches(ticket, query)), [source, type, area, state, level, onlyCritical, query])
  const ordered = useMemo(() => [...visible].sort(byPriority), [visible])

  /* ---------------------------------------------------------- selección */
  const [tab, setTab] = useState<'incidencias' | 'flota'>(fleetView ? 'flota' : 'incidencias')
  const [ticketId, setTicketId] = useState<string | undefined>(
    demo && (!embedded || matchMedia('(min-width: 900px)').matches) ? replay.ticketId : undefined)
  const [vehicleId, setVehicleId] = useState<string>()
  const [hoveredId, setHoveredId] = useState<string>()
  // En pantallas chicas el panel es una hoja: arranca cerrada para que lo primero sea el mapa.
  const [panelOpen, setPanelOpen] = useState(() => !embedded && matchMedia('(min-width: 901px)').matches)
  const [focus, setFocus] = useState<MapFocus>()

  const selected = source.find(ticket => ticket.id === ticketId)
  const selectTicket = useCallback((id?: string) => {
    setTicketId(id)
    if (id) { setTab('incidencias'); setVehicleId(undefined); setPanelOpen(true) }
  }, [])
  const selectVehicle = useCallback((id: string) => {
    setVehicleId(id)
    setTab('flota')
    setTicketId(undefined)
    setPanelOpen(true)
  }, [])

  /* ------------------------------------------------------------- capas */
  const [layers, setLayers] = useState({ incidents: true, heat: true, vehicles: fleetView })
  const [layersOpen, setLayersOpen] = useState(false)
  // La leyenda arranca abierta donde hay lugar y plegada en pantallas angostas.
  const [legendOpen, setLegendOpen] = useState(() => !embedded && matchMedia('(min-width: 1281px)').matches)
  useEffect(() => { setLayers(current => ({ ...current, vehicles: fleetView || current.vehicles })) }, [fleetView])
  const toggleLayer = (key: keyof typeof layers) => setLayers(current => ({ ...current, [key]: !current[key] }))

  /* ---------------------------------------------------------- lecturas */
  const counts = useMemo(() => countByStatus(source), [source])
  const activeCount = source.filter(isActive).length
  const criticalCount = source.filter(ticket => isActive(ticket) && isCritical(ticket)).length
  const zones = useMemo(() => hottestZones(source, 1), [source])
  const readings = useMemo(() => readFleet(progress, phase), [progress, phase])
  const fleetRows = useMemo(() => readings.filter(reading =>
    (!fleetName || reading.vehicle.fleet === fleetName) &&
    (!query || `${reading.vehicle.label} ${reading.vehicle.id} ${reading.vehicle.fleet}`.toLowerCase().includes(query.trim().toLowerCase()))),
  [readings, fleetName, query])
  const vehicleReading = readings.find(reading => reading.vehicle.id === vehicleId)
  const vehicleFinds = useMemo(() => {
    if (!vehicleReading) return emptyTickets
    const mine = new Set(detections.filter(d => d.vehicle === vehicleReading.vehicle.id && d.at <= progress).map(d => d.ticketId))
    return liveTickets.filter(ticket => mine.has(ticket.id))
  }, [vehicleReading, progress, liveTickets])

  /* --------------------------------------------------------- aviso vivo */
  const [toastStep, setToastStep] = useState<number>()
  useEffect(() => {
    setToastStep(step)
    const timer = window.setTimeout(() => setToastStep(undefined), 8000)
    return () => window.clearTimeout(timer)
  }, [step])
  const replayTicket = liveTickets.find(ticket => ticket.id === replay.ticketId)
  const toast = toastStep === undefined || fleetView ? undefined : replayToast(toastStep, replayTicket, t)

  /* -------------------------------------------------------------- teclado */
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (ticketId || vehicleId) { setTicketId(undefined); setVehicleId(undefined) }
      else { setLayersOpen(false); setFiltersOpen(false) }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [ticketId, vehicleId])

  function resetRun() {
    setTicketId(undefined)
    fleetMeters.current = 0
    setProgress(0)
    setPlaying(false)
    setVersion(current => current + 1)
  }

  const Root = embedded ? 'div' : 'main'
  const detailOpen = Boolean(selected || vehicleReading)

  return <Root className={`console${embedded ? ' console-embedded' : ''}`} data-view={view}>
    {!embedded && <nav className="rail" aria-label={t('Navegación principal')}>
      <a className="rail-brand" href="#" aria-label={t('Urbis, inicio')}><img className="mark" src="/logo.svg" alt="" /></a>
      <ul>
        <li><a href="#mapa" aria-current={fleetView ? undefined : 'page'}><Icon name="mapa" size={21} /><span>{t('Mapa')}</span></a></li>
        <li><a href="#simulacion" aria-current={fleetView ? 'page' : undefined}><Icon name="flota" size={21} /><span>{t('Flota')}</span></a></li>
        <li><a href="#impacto"><Icon name="impacto" size={21} /><span>{t('Impacto')}</span></a></li>
      </ul>
      <LanguageToggle className="rail-lang" />
    </nav>}

    <div className="console-main">
      <header className="console-header">
        <div className="console-where">
          {embedded && <span className="brand"><img className="mark" src="/logo.svg" alt="" /><strong>Urbis</strong></span>}
          <h1>{fleetView ? t('Patrullaje en curso') : t('Incidencias')}</h1>
          <span className="console-sub">
            <Icon name="ubicacion" size={14} />{city}
            <span className="console-dot" aria-hidden="true" />
            <span className="mono">{date}</span>
          </span>
        </div>
        <div className="console-actions">
          <span className="sim-badge" title={t('Ningún dato de esta pantalla proviene de un equipo real.')}>
            <Icon name="info" size={14} />{t('Datos simulados')}
          </span>
          <div className="popover-host">
            <button type="button" className="console-action" aria-expanded={layersOpen} aria-controls={layersId}
              onClick={() => setLayersOpen(open => !open)}>
              <Icon name="capas" size={16} />{t('Capas')}
            </button>
            <div id={layersId} className="popover" hidden={!layersOpen}>
              <p className="micro">{t('Qué se dibuja sobre el mapa')}</p>
              <label><input type="checkbox" checked={layers.incidents} onChange={() => toggleLayer('incidents')} />{t('Incidencias')}</label>
              <label><input type="checkbox" checked={layers.heat} onChange={() => toggleLayer('heat')} />{t('Zonas de calor')}</label>
              <label><input type="checkbox" checked={layers.vehicles} onChange={() => toggleLayer('vehicles')} disabled={fleetView} />{t('Móviles')}</label>
              {fleetView && <p className="popover-note">{t('En Flota los móviles quedan siempre visibles.')}</p>}
            </div>
          </div>
          {!embedded && <a className="console-action" href="#impacto"><Icon name="impacto" size={16} />{t('Impacto')}</a>}
        </div>
      </header>

      <div className="ops-bar">
        {fleetView ? <>
          <Metric label={t('Móviles')} value={`${phase === 'en-recorrido' ? totalVehicles : 0}/${totalVehicles}`} />
          <Metric label={t('Estado')} value={t(phaseLabel[phase])} />
          <Metric label={t('Hora simulada')} value={clock(progress)} tone="accent" />
          <Metric label={t('Detecciones')} value={`${detectedCount}/${totalDetections}`} />
          <Metric label={t('Rango de cámara')} value={rangeMeters} unit=" m" />
          <FleetControls playing={playing} done={runComplete} progress={progress} speed={speed}
            onPlay={() => setPlaying(!playing)} onSpeed={setSpeed} onReset={resetRun} />
        </> : <>
          <Metric label={t('Activas')} value={activeCount} tone="accent" />
          <button type="button" className="metric metric-button" aria-pressed={onlyCritical}
            onClick={() => setOnlyCritical(!onlyCritical)}
            title={onlyCritical ? t('Quitar el filtro') : t('Ver solo estas en el mapa')}>
            <span className="micro"><i className="legend-dot level-alta" aria-hidden="true" />{t('Alta o extrema')}</span>
            <strong className="mono">{criticalCount}</strong>
          </button>
          <StatusMetric label={t('Área avisada')} value={counts['Área avisada'] ?? 0} status="Área avisada"
            active={state === 'Área avisada'} onToggle={() => setState(state === 'Área avisada' ? '' : 'Área avisada')} />
          {!embedded && <StatusMetric label={t('Posibles resueltas')} value={counts['Posiblemente resuelta'] ?? 0} status="Posiblemente resuelta"
            active={state === 'Posiblemente resuelta'} onToggle={() => setState(state === 'Posiblemente resuelta' ? '' : 'Posiblemente resuelta')} />}
          {!embedded && <StatusMetric label={t('Confirmadas')} value={counts['Resolución confirmada'] ?? 0} status="Resolución confirmada"
            active={state === 'Resolución confirmada'} onToggle={() => setState(state === 'Resolución confirmada' ? '' : 'Resolución confirmada')} />}
          {!embedded && zones[0] && <ZoneMetric place={zones[0].place} count={zones[0].count}
            onFocus={() => {
              const target = zoneCenter(source, zones[0].place)
              if (target) setFocus({ center: target, zoom: 14.2, at: Date.now() })
            }} />}
        </>}
      </div>

      <div className="console-body">
        <section className="map-stage" ref={stage} aria-label={fleetView ? t('Simulación de patrullaje') : t('Mapa urbano')}>
          <CityMap tickets={layers.incidents ? visible : emptyTickets} heatTickets={visible}
            selected={selected} hoveredId={hoveredId} onSelect={selectTicket} onHover={setHoveredId}
            onSelectVehicle={selectVehicle} embedded={embedded} fleet={fleet}
            showIncidents={layers.incidents} showHeat={layers.heat} showVehicles={layers.vehicles} focus={focus} />

          <div className="live-region" role="status" aria-live="polite">
            {toast && selected?.id !== replay.ticketId && <button key={toast.title} className="live-toast" onClick={() => selectTicket(replay.ticketId)}>
              <span className="live-dot" aria-hidden="true" />
              <span><strong>{toast.title}</strong><small>{toast.detail}</small></span>
            </button>}
          </div>

          {fleetView && !progress && !playing && <div className="run-start">
            <p>{t('{count} vehículos que ya circulan por {city}, cada uno con una cámara de {range} m de rango.',
              { count: vehicles.length, city, range: rangeMeters })}</p>
            <button type="button" className="btn-accent" onClick={() => setPlaying(true)}>
              <Icon name="play" size={15} />{t('Iniciar recorrido')}
            </button>
          </div>}

          <div className="map-legend" data-open={legendOpen}>
            <button type="button" className="legend-toggle" aria-expanded={legendOpen} onClick={() => setLegendOpen(open => !open)}>
              <Icon name="info" size={14} />{t('Leyenda')}
            </button>
            <div className="legend-group">
              <span className="micro">{t('Gravedad')}</span>
              {severityOrder.map(name => <span key={name} className="legend-item">
                <i className={`legend-dot level-${name.toLowerCase()}`} />{t(name)}
              </span>)}
            </div>
            <div className="legend-group">
              <span className="micro">{t('Estado')}</span>
              {statuses.map(name => <span key={name} className="legend-item">
                <i className={`legend-ring status-${name === 'Detectada' ? 'detectada' : name === 'Área avisada' ? 'avisada' : name === 'Posiblemente resuelta' ? 'posible' : 'confirmada'}`} />{t(name)}
              </span>)}
            </div>
            {layers.heat && <div className="legend-group">
              <span className="micro">{t('Zonas')}</span>
              <span className="legend-item"><i className="legend-box zone-observed" />{t('Observada, sin tickets activos')}</span>
              <span className="legend-item"><i className="legend-box zone-warm" />{t('Menor concentración')}</span>
              <span className="legend-item"><i className="legend-box zone-hot" />{t('Mayor concentración de incidencias')}</span>
            </div>}
            {layers.vehicles && <div className="legend-group">
              <span className="micro">{t('Flota')}</span>
              {fleetNames.map(name => <span key={name} className="legend-item">
                <i className="legend-dot" style={{ background: fleetColors[name] }} />{t(name)}
              </span>)}
            </div>}
          </div>
        </section>

        <button type="button" className="panel-handle" aria-expanded={panelOpen} onClick={() => setPanelOpen(open => !open)}>
          <Icon name={panelOpen ? 'cerrar' : 'filtro'} size={15} />
          {panelOpen ? t('Ver el mapa') : t('Ver la lista ({count})', { count: ordered.length })}
        </button>

        <aside className="panel" data-open={panelOpen} aria-label={t('Panel de trabajo')}>
          <div className="panel-tabs" role="tablist" aria-label={t('Panel de trabajo')}
            onKeyDown={event => {
              // Flechas entre pestañas: lo que espera quien navega un tablist con el teclado.
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
              event.preventDefault()
              const next = tab === 'incidencias' ? 'flota' : 'incidencias'
              setTab(next)
              if (next === 'incidencias') setVehicleId(undefined); else setTicketId(undefined)
              document.getElementById(`${panelId}-tab-${next}`)?.focus()
            }}>
            <button type="button" role="tab" id={`${panelId}-tab-incidencias`} aria-controls={`${panelId}-body`}
              aria-selected={tab === 'incidencias'} tabIndex={tab === 'incidencias' ? 0 : -1}
              onClick={() => { setTab('incidencias'); setVehicleId(undefined) }}>
              {t('Incidencias')}<span className="tab-count mono">{ordered.length}</span>
            </button>
            <button type="button" role="tab" id={`${panelId}-tab-flota`} aria-controls={`${panelId}-body`}
              aria-selected={tab === 'flota'} tabIndex={tab === 'flota' ? 0 : -1}
              onClick={() => { setTab('flota'); setTicketId(undefined) }}>
              {t('Flota')}<span className="tab-count mono">{fleetRows.length}</span>
            </button>
            <button type="button" className="btn-quiet panel-close" aria-label={t('Ver el mapa')} onClick={() => setPanelOpen(false)}>
              <Icon name="cerrar" size={16} />
            </button>
          </div>

          {!detailOpen && <div className="panel-filters">
            <Search value={query} onChange={setQuery}
              placeholder={tab === 'flota' ? t('Buscar móvil o flota') : t('Buscar por calle, tipo, área o ticket')} />
            {tab === 'incidencias' ? <>
              <button type="button" className="filters-toggle" aria-expanded={filtersOpen} aria-controls={filtersId}
                onClick={() => setFiltersOpen(open => !open)}>
                <Icon name="filtro" size={15} />{t('Filtros')}{filterCount > 0 && <span className="tab-count mono">{filterCount}</span>}
              </button>
              <div id={filtersId} className="filter-row" hidden={!filtersOpen}>
                <Select label="Tipo" options={types} value={type} onChange={setType} />
                <Select label="Estado" options={statuses} value={state} onChange={setState} />
                <Select label="Área" options={areas} value={area} onChange={setArea} />
                <Select label="Gravedad" options={[...severityOrder]} value={level} onChange={setLevel} />
                {(filterCount > 0 || query) && <button type="button" className="btn-quiet filters-clear" onClick={clearFilters}>{t('Limpiar')}</button>}
              </div>
            </> : <div className="filter-row">
              <Select label="Flota" options={fleetNames} value={fleetName} onChange={setFleetName} />
            </div>}
          </div>}

          <div className="panel-body" id={`${panelId}-body`} role="tabpanel" aria-labelledby={`${panelId}-tab-${tab}`}>
            {tab === 'incidencias'
              ? selected
                ? <IncidentDetail ticket={selected} onBack={() => setTicketId(undefined)} />
                : fleetView && !detectedCount
                  ? <Empty title={t('Todavía no hay detecciones')}
                    detail={t('Iniciá el recorrido: las incidencias aparecen cuando un móvil pasa cerca.')} />
                  : <IncidentList tickets={ordered} selectedId={ticketId} onSelect={selectTicket} onHover={setHoveredId} />
              : vehicleReading
                ? <VehicleDetail reading={vehicleReading} tickets={vehicleFinds}
                  onBack={() => setVehicleId(undefined)} onSelectTicket={selectTicket} />
                : <FleetList readings={fleetRows} selectedId={vehicleId} onSelect={selectVehicle} />}
          </div>
        </aside>
      </div>
    </div>
  </Root>
}
