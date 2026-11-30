import { useEffect, useRef } from 'react'
import { useLanguage } from '../i18n'
import { auditTrail, status, type Ticket } from '../tickets'
import { Icon, iconForType } from './Icon'
import { Empty, Field, SeverityTag, slugLevel, StatusMark, StatusTag } from './bits'
import { lastSeen, sightings, whereLabel } from './ops'

/* --------------------------------------------------------------- lista */

export function IncidentList({ tickets, selectedId, onSelect, onHover }: {
  tickets: Ticket[]
  selectedId?: string
  onSelect: (id: string) => void
  onHover: (id?: string) => void
}) {
  const { t } = useLanguage()
  if (!tickets.length) return <Empty title={t('Ninguna incidencia coincide')}
    detail={t('Probá con otro texto o sacá alguno de los filtros de arriba.')} />

  return <ul className="rows" aria-label={t('Incidencias')}>
    {tickets.map(ticket => {
      const state = status(ticket)
      return <li key={ticket.id}>
        <button type="button" className="row" aria-current={ticket.id === selectedId || undefined}
          onClick={() => onSelect(ticket.id)}
          onPointerEnter={() => onHover(ticket.id)}
          onPointerLeave={() => onHover(undefined)}
          onFocus={() => onHover(ticket.id)}
          onBlur={() => onHover(undefined)}>
          <span className={`row-spine level-${slugLevel(ticket.level)}`} aria-hidden="true" />
          <span className="row-glyph" aria-hidden="true"><Icon name={iconForType(ticket.type)} size={19} /></span>
          <span className="row-body">
            <span className="row-top">
              <strong>{t(ticket.type)}</strong>
              <span className="row-time mono">{lastSeen(ticket)}</span>
            </span>
            <span className="row-where">{whereLabel(ticket, t)}</span>
            <span className="row-meta">
              <span className="mono row-id">{ticket.id}</span>
              <span className="row-state"><StatusMark value={state} />{t(state)}</span>
              <span className="row-area">{t(ticket.area)}</span>
            </span>
          </span>
        </button>
      </li>
    })}
  </ul>
}

/* -------------------------------------------------------------- detalle */

export function IncidentDetail({ ticket, onBack }: { ticket: Ticket; onBack: () => void }) {
  const { t } = useLanguage()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { panel.current?.focus({ preventScroll: true }) }, [ticket.id])

  const state = status(ticket)
  const seen = sightings(ticket)
  const where = whereLabel(ticket, t)
  const place = t(ticket.place)
  const next = state === 'Resolución confirmada'
    ? t('El área responsable confirmó la atención en este escenario simulado.')
    : state === 'Detectada'
      ? t('Enviar aviso al área responsable.')
      : state === 'Área avisada'
        ? t('Esperar una nueva pasada para verificar el estado.')
        : t('Confirmar si la incidencia fue atendida.')

  return <div className="detail" ref={panel} tabIndex={-1} aria-label={t('Detalle del ticket {id}', { id: ticket.id })}>
    <div className="detail-head">
      <button type="button" className="btn-quiet detail-back" onClick={onBack}>
        <Icon name="volver" size={16} />{t('Volver a la lista')}
      </button>
      <span className="mono detail-id">{ticket.id}</span>
    </div>

    <div className="detail-title">
      <span className="detail-glyph" aria-hidden="true"><Icon name={iconForType(ticket.type)} size={22} /></span>
      <div>
        <h2>{t(ticket.type)}</h2>
        <p className="detail-where">{where === place ? where : `${where} · ${place}`}</p>
      </div>
    </div>

    <div className="detail-tags">
      <StatusTag value={state} />
      <SeverityTag value={ticket.level} />
    </div>

    <figure className="detail-photo">
      <img src={ticket.photo} alt={t('{type} · imagen ilustrativa', { type: t(ticket.type) })} loading="lazy" />
      <figcaption>{t('Imagen ilustrativa del tipo de incidencia')}</figcaption>
    </figure>

    <dl className="facts">
      <Field label={t('Área responsable')}>{t(ticket.area)}</Field>
      <Field label={t('Estado del aviso')}>
        {ticket.activity.some(entry => entry.kind === 'notice') ? t('Enviado (simulado)') : t('Pendiente')}
      </Field>
      <Field label={t('Última observación')}>{lastSeen(ticket) || t('Sin dato')}</Field>
      <Field label={t('Avistamientos')}>{seen}</Field>
      <Field label={t('Coordenadas')}>
        <span className="mono">{ticket.position[1].toFixed(5)}, {ticket.position[0].toFixed(5)}</span>
      </Field>
      <Field label={t('Incidencia vinculada')}><span className="mono">{ticket.payload.incident_id}</span></Field>
      <Field label={t('Referencia GPS')}>
        {t(ticket.payload.incident.location.reference === 'camara' ? 'Cámara' : 'Incidencia')}
        {' · '}
        {ticket.payload.incident.location.accuracy_m == null
          ? t('Precisión sin dato')
          : `${ticket.payload.incident.location.accuracy_m} m`}
      </Field>
    </dl>

    <section className="detail-audit" aria-labelledby={`audit-${ticket.id}`}>
      <h3 id={`audit-${ticket.id}`}>{t('Auditoría del ticket')}</h3>
      <p className="audit-note">{t('Gestiones y confirmaciones simuladas.')}</p>
      <ol className="timeline">
        {auditTrail(ticket, t).map((entry, index) => <li key={entry.time + entry.actor + index}>
          <time className="mono">{entry.time}</time>
          <div>
            <span className="audit-actor">{entry.actor}</span>
            <strong>{entry.action}</strong>
            <p>{entry.detail}</p>
          </div>
        </li>)}
      </ol>
    </section>

    <p className="detail-next"><span className="micro">{t('Próximo paso')}</span>{next}</p>
  </div>
}
