import { useEffect, useRef } from 'react'
import { useLanguage } from '../i18n'
import { clock, fleetColors, rangeMeters } from '../fleet'
import type { Ticket } from '../tickets'
import { Icon, iconForType } from './Icon'
import { Empty, Field } from './bits'
import { phaseLabel, whereLabel, type VehicleReading } from './ops'

const coord = (value: number) => value.toFixed(5)

export function FleetList({ readings, selectedId, onSelect }: {
  readings: VehicleReading[]
  selectedId?: string
  onSelect: (id: string) => void
}) {
  const { t } = useLanguage()
  if (!readings.length) return <Empty title={t('Ningún móvil coincide')} detail={t('Probá con otro texto o cambiá la flota.')} />

  return <ul className="rows" aria-label={t('Móviles')}>
    {readings.map(reading => <li key={reading.vehicle.id}>
      <button type="button" className="row" aria-current={reading.vehicle.id === selectedId || undefined}
        onClick={() => onSelect(reading.vehicle.id)}>
        <span className="row-spine" style={{ background: fleetColors[reading.vehicle.fleet] }} aria-hidden="true" />
        <span className="row-glyph" aria-hidden="true"><Icon name="flota" size={19} /></span>
        <span className="row-body">
          <span className="row-top">
            <strong>{reading.vehicle.label}</strong>
            <span className="row-time mono">{reading.lastTime ?? '—'}</span>
          </span>
          <span className="row-where">{t(reading.vehicle.fleet)} · {t(phaseLabel[reading.phase])}</span>
          <span className="row-meta">
            <span className="mono row-id">{reading.vehicle.id}</span>
            <span className="row-area">{t('{done} de {total} incidencias', { done: reading.detected, total: reading.assigned })}</span>
          </span>
        </span>
      </button>
    </li>)}
  </ul>
}

export function VehicleDetail({ reading, tickets, onBack, onSelectTicket }: {
  reading: VehicleReading
  tickets: Ticket[]
  onBack: () => void
  onSelectTicket: (id: string) => void
}) {
  const { t, locale } = useLanguage()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { panel.current?.focus({ preventScroll: true }) }, [reading.vehicle.id])

  return <div className="detail" ref={panel} tabIndex={-1} aria-label={t('Detalle del móvil {id}', { id: reading.vehicle.label })}>
    <div className="detail-head">
      <button type="button" className="btn-quiet detail-back" onClick={onBack}>
        <Icon name="volver" size={16} />{t('Volver a la lista')}
      </button>
      <span className="mono detail-id">{reading.vehicle.id}</span>
    </div>

    <div className="detail-title">
      <span className="detail-glyph" style={{ color: fleetColors[reading.vehicle.fleet] }} aria-hidden="true">
        <Icon name="flota" size={22} />
      </span>
      <div>
        <h2>{reading.vehicle.label}</h2>
        <p className="detail-where">{t(reading.vehicle.fleet)}</p>
      </div>
    </div>

    <div className="detail-tags">
      <span className={`status-tag phase-${reading.phase}`}>
        <span className="status-mark" aria-hidden="true" />{t(phaseLabel[reading.phase])}
      </span>
      <span className="severity-tag severity-tag-plain"><Icon name="camara" size={13} />{t('Cámara de {range} m', { range: rangeMeters })}</span>
    </div>

    <dl className="facts">
      <Field label={t('Posición simulada')}>
        <span className="mono">{coord(reading.position[1])}, {coord(reading.position[0])}</span>
      </Field>
      <Field label={t('Hora simulada')}><span className="mono">{clock(reading.meters)}</span></Field>
      <Field label={t('Recorrido')}>{(reading.meters / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km</Field>
      <Field label={t('Incidencias detectadas')}>
        {t('{done} de {total}', { done: reading.detected, total: reading.assigned })}
      </Field>
      <Field label={t('Enlace de datos')}>{t('Simulado · sin equipo real conectado')}</Field>
      <Field label={t('Última detección')}>{reading.lastTime ?? t('Sin dato')}</Field>
    </dl>

    <section className="detail-audit" aria-labelledby={`found-${reading.vehicle.id}`}>
      <h3 id={`found-${reading.vehicle.id}`}>{t('Lo que detectó en este recorrido')}</h3>
      {tickets.length
        ? <ul className="mini-rows">
          {tickets.map(ticket => <li key={ticket.id}>
            <button type="button" className="mini-row" onClick={() => onSelectTicket(ticket.id)}>
              <Icon name={iconForType(ticket.type)} size={16} />
              <span><strong>{t(ticket.type)}</strong><small>{whereLabel(ticket, t)}</small></span>
              <span className="mono">{ticket.id}</span>
            </button>
          </li>)}
        </ul>
        : <p className="audit-note">{t('Todavía no detectó nada en el tramo recorrido.')}</p>}
    </section>
  </div>
}
