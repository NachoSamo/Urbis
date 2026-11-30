// Piezas chicas que comparten los paneles de la consola.
import type { ReactNode } from 'react'
import { useLanguage } from '../i18n'
import { Icon } from './Icon'

/** Marca de estado: color + forma. Un anillo lleno, uno hueco y uno tachado se distinguen sin color. */
export function StatusMark({ value }: { value: string }) {
  return <span className={`status-mark status-${slugStatus(value)}`} aria-hidden="true" />
}

export const slugStatus = (value: string) => ({
  'Detectada': 'detectada',
  'Área avisada': 'avisada',
  'Posiblemente resuelta': 'posible',
  'Resolución confirmada': 'confirmada',
}[value] ?? 'detectada')

export const slugLevel = (value: string) => ({
  Extrema: 'extrema', Alta: 'alta', Media: 'media', Baja: 'baja',
}[value] ?? 'sin')

/** Estado escrito, con su marca al lado. Nunca se muestra el color solo. */
export function StatusTag({ value }: { value: string }) {
  const { t } = useLanguage()
  return <span className={`status-tag status-${slugStatus(value)}`}>
    <StatusMark value={value} />{t(value)}
  </span>
}

export function SeverityTag({ value }: { value: string }) {
  const { t } = useLanguage()
  return <span className={`severity-tag level-${slugLevel(value)}`}>{t('Gravedad {level}', { level: t(value) })}</span>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="field"><dt className="micro">{label}</dt><dd>{children}</dd></div>
}

export function Search({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  const { t } = useLanguage()
  return <div className="search">
    <Icon name="buscar" size={16} />
    <input type="search" value={value} placeholder={placeholder} aria-label={placeholder}
      onChange={event => onChange(event.target.value)} />
    {value && <button type="button" className="btn-quiet search-clear" aria-label={t('Borrar la búsqueda')} onClick={() => onChange('')}>
      <Icon name="cerrar" size={14} />
    </button>}
  </div>
}

/** Desplegable de filtro. Las opciones llegan en español porque son las claves de la lógica. */
export function Select({ label, options, value, onChange }: {
  label: string; options: string[]; value: string; onChange: (value: string) => void
}) {
  const { t } = useLanguage()
  return <select className={value ? 'is-set' : undefined} aria-label={t(label)} value={value}
    onChange={event => onChange(event.target.value)}>
    <option value="">{t(label)}</option>
    {options.map(option => <option key={option} value={option}>{t(option)}</option>)}
  </select>
}

export function Empty({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <div className="empty" role="status">
    <Icon name="buscar" size={22} />
    <strong>{title}</strong>
    <p>{detail}</p>
    {action}
  </div>
}
