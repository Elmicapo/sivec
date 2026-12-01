import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import api from '../services/api'
import { getHistorialEscenario } from '../services/veeduriaService'

import Semaforo from '../components/Semaforo'

export default function DetalleEscenario() {
  const { id } = useParams()
  const { state } = useLocation()
  const origen = state?.origen
  const regreso = ['/', '/escenarios'].includes(origen?.pathname)
    ? { pathname: origen.pathname, search: typeof origen.search === 'string' ? origen.search : '', hash: '#mapa-escenarios' }
    : '/escenarios#mapa-escenarios'
  const [ficha, setFicha] = useState(null)
  const [historial, setHistorial] = useState(null)

  useEffect(() => {
    let activa = true
    api.get(`/escenarios/detalle/${encodeURIComponent(id)}`)
      .then(({ data }) => { if (activa) setFicha({ id, datos: data.data }) })
      .catch(error => { if (activa) setFicha({ id, error: error.response?.data?.message || 'No se pudo consultar el escenario.' }) })
    getHistorialEscenario(encodeURIComponent(id))
      .then(({ data }) => { if (activa) setHistorial({ id, filas: data.data }) })
      .catch(() => { if (activa) setHistorial({ id, error: 'No se pudo consultar el histórico.' }) })
    return () => { activa = false }
  }, [id])

  const enlaceRegreso = <Link className="sivec-button sivec-button-secondary" to={regreso}>← Volver al mapa</Link>
  if (ficha?.id !== id || ficha.error) {
    return <main className="offer-page"><div className="offer-container space-y-6">
      {enlaceRegreso}
      {ficha?.id === id
        ? <p className="offer-state offer-state-error" role="alert">{ficha.error}</p>
        : <p className="offer-state" role="status">Cargando escenario…</p>}
    </div></main>
  }

  const escenario = ficha.datos
  const informes = historial?.id === id ? historial : null
  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        {enlaceRegreso}
        <header className="offer-page-heading"><h1>{escenario.nombre}</h1><p>{escenario.ubicacion}</p></header>
        <section className="offer-filter-panel space-y-4" aria-label="Datos del escenario">
          <dl className="offer-card-details">
            <div><dt>Tipo</dt><dd>{escenario.tipo}</dd></div>
            <div><dt>Aforo</dt><dd>{escenario.capacidad_aforo ?? 'Sin registrar'}</dd></div>
            <div><dt>Semáforo</dt><dd><Semaforo estado={escenario.estado_semaforo} /></dd></div>
            <div><dt>Última actualización del semáforo</dt><dd>{escenario.fecha_ultima_actualizacion || 'Sin registrar'}</dd></div>
            <div><dt>Disciplinas</dt><dd>{escenario.disciplinas.map(d => d.nombre).join(', ') || 'Sin disciplinas vinculadas'}</dd></div>
          </dl>
          <Link className="offer-button offer-button-secondary" to={`/agenda?id_escenario=${id}`} state={{ origen }}>Consultar horarios</Link>
        </section>
        <section className="offer-filter-panel space-y-3">
          <h2>Histórico público del escenario</h2>
          {!informes && <p role="status">Cargando histórico…</p>}
          {informes?.error && <p role="alert">{informes.error}</p>}
          {informes?.filas?.length === 0 && <p>Aún no hay reportes oficializados.</p>}
          {informes?.filas?.length > 0 && <ul className="divide-y divide-gray-200">
            {informes.filas.map(fila => (
              <li key={fila.id_reporte} className="py-3">
                <strong>{fila.estado_anterior && fila.estado_oficializado ? `${fila.estado_anterior} → ${fila.estado_oficializado}` : fila.estado_propuesto}</strong>
                <p>Validó {fila.validado_por || 'CMJ'} · {fila.fecha_validacion || 'Fecha sin registrar'}</p>
                {fila.fecha_cambio_semaforo && <p>Cambio oficial · {fila.fecha_cambio_semaforo}</p>}
              </li>
            ))}
          </ul>}
        </section>
      </div>
    </main>
  )
}
