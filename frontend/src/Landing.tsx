import { useEffect, useRef, useState } from 'react'
import { Console } from './console/Console'
import { LanguageToggle, useLanguage } from './i18n'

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

export function Landing() {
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
    section.scrollIntoView({ behavior: autoPlay ? 'smooth' : 'instant', block: 'start' })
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
const DOC_STATS = { lienzos: 16, oficiales: 7, agregados: 9, decisiones: 163, core: 45, producto: 62, detalle: 45, pitch: 11 }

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
        {visible ? <Console view="mapa" demo embedded /> : <p role="status">{t('Cargando mapa…')}</p>}
      </div>
    </div>
  </section>
}
