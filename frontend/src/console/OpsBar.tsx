// Franja operativa: la lectura de un vistazo. Cada número sale del mock y, cuando filtra,
// el botón queda presionado para que se vea por qué el mapa muestra menos cosas.
import { useLanguage } from '../i18n'
import { SPEEDS } from '../fleet'
import { Icon } from './Icon'
import { StatusMark } from './bits'

export function Metric({ label, value, unit, tone }: { label: string; value: string | number; unit?: string; tone?: 'accent' }) {
  return <div className={`metric${tone ? ' metric-accent' : ''}`}>
    <span className="micro">{label}</span>
    <strong className="mono">{value}{unit && <small>{unit}</small>}</strong>
  </div>
}

export function StatusMetric({ label, value, status, active, onToggle }: {
  label: string; value: number; status: string; active: boolean; onToggle: () => void
}) {
  const { t } = useLanguage()
  return <button type="button" className="metric metric-button" aria-pressed={active} onClick={onToggle}
    title={active ? t('Quitar el filtro') : t('Ver solo estas en el mapa')}>
    <span className="micro"><StatusMark value={status} />{label}</span>
    <strong className="mono">{value}</strong>
  </button>
}

export function ZoneMetric({ place, count, onFocus }: { place: string; count: number; onFocus: () => void }) {
  const { t } = useLanguage()
  return <button type="button" className="metric metric-button metric-zone" onClick={onFocus} title={t('Encuadrar esta zona')}>
    <span className="micro">{t('Zona con más activas')}</span>
    <strong>{t(place)} <span className="mono">{count}</span></strong>
  </button>
}

export function FleetControls({ playing, done, progress, speed, onPlay, onSpeed, onReset }: {
  playing: boolean; done: boolean; progress: number; speed: number
  onPlay: () => void; onSpeed: (speed: number) => void; onReset: () => void
}) {
  const { t } = useLanguage()
  const label = done ? t('Completa') : playing ? t('Pausa') : progress ? t('Seguir') : t('Iniciar')
  return <div className="transport" role="group" aria-label={t('Controles de la simulación')}>
    <button type="button" className="btn-accent transport-play" disabled={done} onClick={onPlay}>
      <Icon name={playing ? 'pausa' : 'play'} size={15} />{label}
    </button>
    <div className="speeds" role="group" aria-label={t('Velocidad de simulación')}>
      {SPEEDS.map(value => <button key={value} type="button" aria-pressed={speed === value} onClick={() => onSpeed(value)}>×{value}</button>)}
    </div>
    <button type="button" className="btn-quiet" disabled={!progress} onClick={onReset} aria-label={t('Reiniciar')}>
      <Icon name="reiniciar" size={16} />
    </button>
  </div>
}
