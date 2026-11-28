import { flushSync } from 'react-dom'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CityMap, type FleetControl } from './CityMap'
import { clock, detectedUntil, detections, endMeters, fleetColors, rangeMeters, SPEEDS, totalDetections, vehicles } from './fleet'
import { auditTrail, automaticNotice, city, locationLabel, replay, status, statuses, tickets, type Ticket } from './tickets'
import { Impact } from './Impact'
import { LanguageProvider, LanguageToggle, useLanguage, type Translate } from './i18n'
import './style.css'

const types = [...new Set(tickets.map(ticket => ticket.type))]
const areas = [...new Set(tickets.map(ticket => ticket.area))]
const replayDelays = [4000, 12000, 55000]
const fleets = Object.keys(fleetColors)
const fleetTickets = tickets.map(automaticNotice)
const emptyTickets: Ticket[] = []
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

function TicketDetail({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  const { t } = useLanguage()
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    card.current?.focus({ preventScroll: true })
  }, [])
  const sightings = ticket.activity.filter(entry => entry.kind === 'sighting')
  const current = status(ticket)
  const next = current === 'Resolución confirmada'
    ? t('El área responsable confirmó la atención en este escenario simulado.')
    : current === 'Detectada'
    ? t('Enviar aviso al área responsable.')
    : current === 'Área avisada'
      ? t('Esperar una nueva pasada para verificar el estado.')
      : t('Confirmar si la incidencia fue atendida.')

  return <section ref={card} className="review ticket-card" role="dialog" tabIndex={-1}
    aria-label={t('Detalle del ticket {id}', { id: ticket.id })}
    onKeyDown={event => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onClose()
    }}>
    <header className="ticket-card-header">
      <div className="review-title"><span className="ticket-id">{ticket.id}</span><button onClick={onClose}>{t('Cerrar')}</button></div>
      <h2>{t(ticket.type)}</h2>
      <p>{locationLabel(ticket, t)} · {t(ticket.place)}</p>
    </header>
    <div className="ticket-card-body">
      <div className="ticket-overview">
        <figure className="ticket-photo">
          <div className="ticket-photo-frame">
            <img src={ticket.photo} alt={t('{type} · imagen ilustrativa', { type: t(ticket.type) })} />
          </div>
          <figcaption>{t('Imagen ilustrativa del tipo de incidencia')}</figcaption>
        </figure>
        <dl className="facts">
          <div><dt>{t('Estado de la incidencia')}</dt><dd>{current === 'Resolución confirmada' ? t('Resuelta (simulada)') : current === 'Posiblemente resuelta' ? t(current) : t('Activa')}</dd></div>
          <div><dt>{t('Estado del aviso')}</dt><dd>{ticket.activity.some(entry => entry.kind === 'notice') ? t('Enviado (simulado)') : t('Pendiente')}</dd></div>
          <div><dt>{t('Incidencia vinculada')}</dt><dd>{ticket.payload.incident_id}</dd></div>
          <div><dt>{t('Referencia GPS')}</dt><dd>{t(ticket.payload.incident.location.reference === 'camara' ? 'Cámara' : 'Incidencia')} · {ticket.payload.incident.location.accuracy_m == null ? t('Precisión sin dato') : `${ticket.payload.incident.location.accuracy_m} m`}</dd></div>
          <div><dt>{t('Área responsable')}</dt><dd>{t(ticket.area)}</dd></div>
          <div><dt>{t('Última observación')}</dt><dd>{sightings[sightings.length - 1]?.time ?? t('Sin dato')}</dd></div>
          <div><dt>{t('Gravedad')}</dt><dd>{t(ticket.level)}</dd></div>
          <div><dt>{t('Avistamientos')}</dt><dd>{sightings.length}</dd></div>
        </dl>
      </div>
      <section className="ticket-audit" aria-labelledby={`audit-${ticket.id}`}>
        <h3 id={`audit-${ticket.id}`}>{t('Auditoría del ticket')}</h3>
        <p className="audit-note">{t('Gestiones y confirmaciones simuladas.')}</p>
        <ol className="timeline" aria-live="polite">
          {auditTrail(ticket, t).map((entry, index) => <li key={entry.time + entry.actor + index}>
            <time>{entry.time}</time>
            <div><span className="audit-actor">{entry.actor}</span>
              <strong>{entry.action}</strong>
              <p>{entry.detail}</p>
            </div>
          </li>)}
        </ol>
      </section>
      <p className="next"><strong>{t('Próximo paso')}</strong>{next}</p>
    </div>
  </section>
}

// label y options llegan en español: son las claves de la lógica de filtros. Solo se traduce lo que se muestra.
function Filter({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  const { t } = useLanguage()
  return <select aria-label={t(label)} value={value} onChange={event => onChange(event.target.value)}>
    <option value="">{t(label)}</option>
    {options.map(option => <option key={option} value={option}>{t(option)}</option>)}
  </select>
}

// Video de fondo o de sección. Sin texto ni controles encima, salvo en reduced motion (ahí muestra controles).
// playWhenVisible: reproduce en loop mientras el video está en pantalla y pausa al salir.
function LandingClip({ id, src, poster, ariaLabel, className, videoRef, playbackRate = 1, playWhenVisible = false, autoPlay, onPlay, onPause, children }: {
  id?: string; src: string; poster?: string; ariaLabel?: string; className?: string
  videoRef?: React.RefObject<HTMLVideoElement | null>; playbackRate?: number; playWhenVisible?: boolean; autoPlay: boolean
  onPlay?: () => void; onPause?: () => void; children?: React.ReactNode
}) {
  const internal = useRef<HTMLVideoElement>(null)
  const node = videoRef ?? internal

  useEffect(() => {
    const el = node.current
    if (!el) return
    el.defaultPlaybackRate = playbackRate
    el.playbackRate = playbackRate
  }, [node, playbackRate])

  useEffect(() => {
    const el = node.current
    if (!playWhenVisible || !autoPlay || !el) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void el.play().catch(() => {})
      else el.pause()
    }, { threshold: 0.5 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [node, playWhenVisible, autoPlay])

  return <video ref={node} id={id} className={className} muted loop playsInline
    autoPlay={autoPlay && !playWhenVisible} controls={!autoPlay && playWhenVisible}
    preload={autoPlay ? 'metadata' : 'none'} poster={poster}
    aria-hidden={ariaLabel ? undefined : true} aria-label={ariaLabel}
    onPlay={onPlay} onPause={onPause}>
    <source src={src} type="video/mp4" />
    {children}
  </video>
}

function Landing() {
  const { t } = useLanguage()
  const [autoPlay] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [playing, setPlaying] = useState(false)
  const film = useRef<HTMLVideoElement>(null)
  const system = useRef<HTMLElement>(null)
  const explainer = useRef<HTMLElement>(null)
  const top = useRef<HTMLElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [docsOpen, setDocsOpen] = useState(false)
  const closeMenus = () => { setMenuOpen(false); setDocsOpen(false) }

  useEffect(() => {
    if (!menuOpen && !docsOpen) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeMenus() }
    const onPointer = (event: PointerEvent) => { if (!top.current?.contains(event.target as Node)) closeMenus() }
    addEventListener('keydown', onKey)
    addEventListener('pointerdown', onPointer)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onPointer)
    }
  }, [menuOpen, docsOpen])

  function scrollToSection(section: HTMLElement | null) {
    if (!section) return
    section.focus({ preventScroll: true })
    section.scrollIntoView({
      behavior: autoPlay ? 'smooth' : 'instant',
      block: 'start',
    })
  }

  return <main className="landing">
    <header className="landing-top" ref={top}>
      <a className="brand" href="#" aria-label={t('Urbis, inicio')}><img className="mark" src="/logo.svg" alt="" /><strong>Urbis</strong></a>
      <div className="landing-top-actions">
        <LanguageToggle className="lang-toggle-mobile" />
        <button type="button" className="landing-menu-toggle" aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(open => !open)}>{t('Menú')}</button>
      </div>
      <nav id="landing-menu" className={menuOpen ? 'open' : undefined} aria-label={t('Navegación principal')}
        onClick={event => {
          if (!(event.target as Element).closest('.landing-docs-toggle, .landing-menu-toggle')) closeMenus()
        }}>
        <button type="button" className="landing-scroll-link landing-how-link" onClick={() => scrollToSection(explainer.current)}>{t('Cómo funciona')}</button>
        <button type="button" className="landing-section-link landing-scroll-link" onClick={() => scrollToSection(system.current)}>{t('Prototipo')}</button>
        <a className="landing-ghost" href="#impacto">{t('Impacto')}</a>
        <div className="landing-docs">
          <button type="button" className="landing-docs-toggle landing-scroll-link" aria-expanded={docsOpen} aria-controls="landing-docs-list" onClick={() => setDocsOpen(open => !open)}>{t('Documentación')}</button>
          <div id="landing-docs-list" className="landing-docs-list" hidden={!docsOpen}>
            <a href="/mural-mesa24.html">{t('Lienzos')}</a>
            <a href="/decision-log.html">Decision log</a>
          </div>
        </div>
        <a className="landing-cta" href="#mapa">{t('Abrir mapa')}</a>
        <LanguageToggle className="lang-toggle-desktop" />
      </nav>
    </header>
    <section className="landing-hero" aria-labelledby="landing-title">
      <LandingClip id="landing-film" videoRef={film} src="/demo-vision.mp4" poster="/demo-vision.webp" autoPlay={autoPlay}
        playbackRate={1.5} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <div className="landing-copy">
        <h1 id="landing-title">{t('Detección urbana')}<br />{t('desde el patrullaje')}</h1>
        <p>{t('Visión por computadora para detectar incidencias en la calle y avisar a quien puede atenderlas.')}</p>
        <button type="button" className="landing-cta" onClick={() => scrollToSection(system.current)}>{t('Ver el sistema')}</button>
      </div>
      <button type="button" className="landing-play" aria-controls="landing-film" onClick={() => {
        const video = film.current
        if (!video) return
        if (video.paused) void video.play().catch(() => setPlaying(false))
        else video.pause()
      }}>{playing ? t('Pausar video') : t('Reproducir video')}</button>
    </section>
    <LandingSystem sectionRef={system} />
    <section className="landing-explainer" id="como-funciona" ref={explainer} tabIndex={-1} aria-labelledby="landing-process">
      <p className="landing-eyebrow">{t('Del patrullaje a la acción')}</p>
      <h2 id="landing-process">{t('Cada recorrido deja evidencia')}</h2>
      <p>{t('Con los recorridos que el municipio ya realiza, Urbis reúne detecciones en un mapa que permite revisar qué pasó y decidir cómo actuar.')}</p>
      <ol>
        <li><span>01</span><h3>{t('Detectar')}</h3><p>{t('La cámara registra incidencias como baches, ramas caídas y contenedores rebalsados.')}</p></li>
        <li><span>02</span><h3>{t('Ubicar')}</h3><p>{t('El mapa reúne evidencia, ubicación y avistamientos en el ticket de cada incidencia.')}</p></li>
        <li><span>03</span><h3>{t('Derivar')}</h3><p>{t('La auditoría del ticket muestra qué sistema o agente gestionó el caso y a qué área se derivó.')}</p></li>
      </ol>
      <LandingClip className="landing-explainer-video" src="/presentacion_urbis.mp4" ariaLabel={t('Video de presentación de Urbis')}
        autoPlay={autoPlay} playWhenVisible>
        {t('Tu navegador no puede reproducir este video.')}
      </LandingClip>
    </section>
    <LandingDocs />
  </main>
}

// Conteos tomados de harness/proceso/mural-mesa24.html y frontend/public/decision-log.html.
// Si cambian esos archivos, actualizar acá a mano (no lo verifica el smoke check).
const DOC_STATS = { lienzos: 16, oficiales: 7, agregados: 9, decisiones: 149, core: 43, producto: 56, detalle: 39, pitch: 11 }

function LandingDocs() {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    const onPointer = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }
    addEventListener('keydown', onKey)
    addEventListener('pointerdown', onPointer)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return <section className="landing-docs-section" ref={box} aria-labelledby="landing-docs-title">
    <p className="landing-eyebrow">{t('Del patrullaje a la acción')}</p>
    <h2 id="landing-docs-title">{t('Así llevamos a cabo el proceso')}</h2>
    <p>{t('Dieciséis lienzos y {decisiones} decisiones.', { decisiones: DOC_STATS.decisiones })}</p>
    <div className="landing-docs-stats">
      <div className="landing-docs-stat">
        <strong>{DOC_STATS.lienzos}</strong>
        <span>{t('lienzos de trabajo')}</span>
        <small>{t('{oficiales} oficiales · {agregados} agregados', { oficiales: DOC_STATS.oficiales, agregados: DOC_STATS.agregados })}</small>
      </div>
      <div className="landing-docs-stat">
        <strong>{DOC_STATS.decisiones}</strong>
        <span>{t('decisiones registradas')}</span>
        <small>{t('{core} core · {producto} producto', { core: DOC_STATS.core, producto: DOC_STATS.producto })}</small>
        <small>{t('{detalle} detalle · {pitch} pitch', { detalle: DOC_STATS.detalle, pitch: DOC_STATS.pitch })}</small>
      </div>
    </div>
    <div className="landing-docs">
      <button type="button" className="landing-docs-toggle" aria-expanded={open} aria-controls="landing-docs-section-list" onClick={() => setOpen(o => !o)}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> {t('Documentación')}
      </button>
      <div id="landing-docs-section-list" className="landing-docs-list" hidden={!open}>
        <a href="/mural-mesa24.html">{t('Lienzos · Mesa 24')}</a>
        <a href="/decision-log.html">Decision log</a>
      </div>
    </div>
  </section>
}

function LandingSystem({ sectionRef }: { sectionRef: React.Ref<HTMLElement> }) {
  const { t } = useLanguage()
  const screen = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!screen.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setVisible(true)
      observer.disconnect()
    }, { rootMargin: '150px' })
    observer.observe(screen.current)
    return () => observer.disconnect()
  }, [])

  return <section className="landing-prototype" id="prototipo" ref={sectionRef} tabIndex={-1} aria-labelledby="landing-prototype-title">
    <div className="landing-system-copy">
      <h2 id="landing-prototype-title">{t('El sistema de Urbis')}</h2>
      <p>{t('Explorá las detecciones en el mapa y abrí un ticket para ver qué se detectó, a quién le corresponde y cómo se gestionó el caso.')}</p>
      <a className="landing-cta" href="#mapa">{t('Abrir mapa completo')}</a>
    </div>
    <div className="landing-monitor">
      <div className="landing-monitor-screen" ref={screen}>
        {visible ? <App demo embedded /> : <p role="status">{t('Cargando mapa…')}</p>}
      </div>
    </div>
  </section>
}

function App({ demo = false, embedded = false, simulation = false }: { demo?: boolean; embedded?: boolean; simulation?: boolean }) {
  const { t } = useLanguage()
  const [id, setId] = useState<string | undefined>(demo && (!embedded || matchMedia('(min-width: 681px)').matches) ? replay.ticketId : undefined)
  const [step, setStep] = useState(demo ? 1 : 0)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersId = useId()
  const [type, setType] = useState('')
  const [area, setArea] = useState('')
  const [state, setState] = useState('')
  const filterCount = [type, area, state].filter(Boolean).length
  useEffect(() => {
    if (simulation) return
    const timers = replayDelays.map((delay, index) => window.setTimeout(() => setStep(index + 1), delay))
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [simulation])

  const activeTickets = useMemo(() => tickets
    .filter(ticket => step > 0 || ticket.id !== replay.ticketId)
    .map(ticket => ticket.id === replay.ticketId ? { ...ticket, activity: [...ticket.activity, ...replay.activity.slice(0, step - 1)] } : ticket)
    .map(automaticNotice),
  [step])
  const visible = useMemo(() => activeTickets.filter(ticket =>
    (!type || ticket.type === type) && (!area || ticket.area === area) && (!state || status(ticket) === state)),
  [activeTickets, type, area, state])
  const selected = (simulation ? fleetTickets : visible).find(ticket => ticket.id === id)
  const replayTicket = activeTickets.find(ticket => ticket.id === replay.ticketId)
  // El aviso guarda solo el paso; el texto se arma con el idioma activo y se oculta a los 8 s de cada avance.
  const [toastStep, setToastStep] = useState<number>()
  useEffect(() => {
    setToastStep(step)
    const timer = window.setTimeout(() => setToastStep(undefined), 8000)
    return () => window.clearTimeout(timer)
  }, [step]) // solo avisa cuando avanza la simulación
  const toast = toastStep === undefined ? undefined : replayToast(toastStep, replayTicket, t)

  const fleetMeters = useRef(0)
  const [fleetPlaying, setFleetPlaying] = useState(false)
  const [fleetSpeed, setFleetSpeed] = useState(60)
  const [fleetVersion, setFleetVersion] = useState(0)
  const [fleetProgress, setFleetProgress] = useState(0)
  const onFleetProgress = useCallback((meters: number) => {
    setFleetProgress(meters)
    if (meters >= endMeters) setFleetPlaying(false)
  }, [])
  function resetFleet() {
    setId(undefined)
    fleetMeters.current = 0
    setFleetProgress(0)
    setFleetPlaying(false)
    setFleetVersion(version => version + 1)
  }
  const fleet: FleetControl = { meters: fleetMeters, playing: fleetPlaying, speed: fleetSpeed, version: fleetVersion, tickets: fleetTickets, onProgress: onFleetProgress }
  const fleetCount = detectedUntil(fleetProgress)
  const fleetDone = fleetCount === totalDetections
  const fleetHeatTickets = useMemo(() => {
    if (!simulation) return emptyTickets
    const detectedIds = new Set(detections.slice(0, fleetCount).map(detection => detection.ticketId))
    return fleetTickets.filter(ticket => detectedIds.has(ticket.id))
  }, [simulation, fleetCount])

  const mapCanvas = useRef<HTMLDivElement>(null)
  const selectTicket = useCallback((ticketId?: string) => setId(ticketId), [])

  const Container = embedded ? 'div' : 'main'
  const MapHeading = embedded ? 'h3' : 'h1'

  return <Container className={embedded ? 'embedded-system' : undefined}>
    <header className="top">
      <div className="brand">
        {embedded
          ? <span className="brand"><img className="mark" src="/logo.svg" alt="" /><strong>Urbis</strong></span>
          : <a className="brand" href="#"><img className="mark" src="/logo.svg" alt="" /><strong>Urbis</strong></a>}
        <span className="city">{city}</span>
      </div>
      <div className="top-meta">
        {!embedded && <nav className="view-switch" aria-label={t('Vistas')}>
          <a href="#mapa" aria-current={simulation ? undefined : 'page'}>{t('Mapa')}</a>
          <a href="#simulacion" aria-current={simulation ? 'page' : undefined}>{t('Flota')}</a>
          <a href="#impacto">{t('Impacto')}</a>
        </nav>}
        {!simulation && <button type="button" className="filters-toggle" aria-expanded={filtersOpen} aria-controls={filtersId}
          onClick={() => setFiltersOpen(open => !open)}>
          {filtersOpen ? t('Ocultar filtros') : t('Filtros')}{filterCount > 0 ? ` (${filterCount})` : ''}
        </button>}
        {!embedded && <LanguageToggle />}
      </div>
    </header>
    <section className="workspace" aria-label={t('Monitoreo urbano')}>
      <div className="map-stage">
        <MapHeading><span className="sr-only">{simulation ? t('Simulación de patrullaje') : t('Mapa urbano')}</span></MapHeading>
        <div className="map-toolbar" id={filtersId} hidden={!filtersOpen}>
          <div className="filters">
            <Filter label="Tipo" options={types} value={type} onChange={setType} />
            <Filter label="Estado" options={statuses} value={state} onChange={setState} />
            <Filter label="Área" options={areas} value={area} onChange={setArea} />
          </div>
        </div>
        {simulation && <div className="map-toolbar">
          <div className="fleet-controls" aria-label={t('Controles de la simulación')}>
            <button type="button" className="fleet-play" disabled={fleetDone} onClick={() => setFleetPlaying(!fleetPlaying)}>
              {fleetDone ? t('Completa') : fleetPlaying ? t('Pausa') : fleetProgress ? t('Seguir') : t('Iniciar')}
            </button>
            <div className="fleet-speeds" role="group" aria-label={t('Velocidad de simulación')}>
              {SPEEDS.map(speed => <button key={speed} type="button" aria-pressed={fleetSpeed === speed} onClick={() => setFleetSpeed(speed)}>×{speed}</button>)}
            </div>
            <button type="button" disabled={!fleetProgress} onClick={resetFleet}>{t('Reiniciar')}</button>
            <span className="fleet-clock" aria-label={t('Hora simulada')}>{clock(fleetProgress)}</span>
          </div>
        </div>}
        <div className="map-canvas" ref={mapCanvas} tabIndex={-1}>
          {!simulation && !visible.length && <p className="map-empty" role="status">{t('No hay incidencias con estos filtros.')}</p>}
          <div className="live-region" role="status" aria-live="polite">
            {!simulation && toast && selected?.id !== replay.ticketId && <button key={toast.title} className="live-toast" onClick={() => setId(replay.ticketId)}>
              <span className="live-dot" aria-hidden="true" />
              <span><strong>{toast.title}</strong><small>{toast.detail}</small></span>
            </button>}
          </div>
          <CityMap tickets={simulation ? emptyTickets : visible} selected={selected} onSelect={selectTicket}
            embedded={embedded} fleet={simulation ? fleet : undefined}
            heatTickets={simulation ? fleetHeatTickets : visible} />
          {simulation && !fleetProgress && !fleetPlaying && <div className="fleet-start">
            <p>{t('{count} vehículos que ya circulan por {city}, cada uno con una cámara de {range} m de rango.', { count: vehicles.length, city, range: rangeMeters })}</p>
            <button type="button" className="fleet-play" onClick={() => setFleetPlaying(true)}>{t('Iniciar recorrido')}</button>
          </div>}
          {simulation && <div className="map-key fleet-key" aria-label={t('Leyenda de flota')}>
            {fleets.map(name => <span key={name}><i className="dot" style={{ background: fleetColors[name] }} />{t(name)}</span>)}
            <span><i className="dot fleet-range-swatch" />{t('Rango de cámara {range} m', { range: rangeMeters })}</span>
          </div>}
          <div className="map-key" aria-label={t('Leyenda de zonas de calor')}>
            <span><i className="swatch observed" />{t('Observada, sin tickets activos')}</span>
            <span><i className="swatch warm" />{t('Menor concentración')}</span>
            <span><i className="swatch hot" />{t('Mayor concentración de incidencias')}</span>
          </div>
          {selected && <TicketDetail key={selected.id} ticket={selected}
            onClose={() => {
              const marker = mapCanvas.current?.querySelector<HTMLButtonElement>(`[data-ticket-id="${CSS.escape(selected.id)}"]`)
              if (marker) marker.focus({ preventScroll: true })
              else mapCanvas.current?.focus({ preventScroll: true })
              setId(undefined)
            }} />}
        </div>
      </div>
    </section>
  </Container>
}

const readPage = () => ['#mapa', '#mapa/deteccion', '#impacto', '#simulacion'].includes(location.hash) ? location.hash : ''

function Site() {
  const [page, setPage] = useState(readPage)
  useEffect(() => {
    function navigate() {
      const next = readPage()
      if (next === page) return
      const update = () => {
        flushSync(() => setPage(next))
        const anchor = document.getElementById(location.hash.slice(1))
        if (anchor) anchor.scrollIntoView()
        else window.scrollTo(0, 0)
      }
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.startViewTransition(update)
      } else {
        update()
      }
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [page])
  if (page === '#impacto') return <Impact />
  if (page === '#simulacion') return <App key="simulacion" simulation />
  if (page === '#mapa/deteccion') return <App key="deteccion" demo />
  return page === '#mapa' ? <App key="mapa" /> : <Landing />
}

createRoot(document.getElementById('root')!).render(<LanguageProvider><Site /></LanguageProvider>)
