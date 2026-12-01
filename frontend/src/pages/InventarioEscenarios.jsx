import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getEscenarios } from '../services/veeduriaService'

import Semaforo from '../components/Semaforo'

export default function InventarioEscenarios() {
  const [consulta, setConsulta] = useState(null)
  const [filtros, setFiltros] = useSearchParams()
  const color = filtros.get('estado') || ''
  useEffect(() => {
    let activa = true
    getEscenarios()
      .then(({ data }) => { if (activa) setConsulta({ filas: data.data }) })
      .catch(() => { if (activa) setConsulta({ error: 'No se pudo cargar el inventario de escenarios.' }) })
    return () => { activa = false }
  }, [])
  const filas = consulta?.filas?.filter(escenario => !color || escenario.estado_semaforo === color)

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading"><h1>Escenarios de Apartadó</h1></header>
        <section className="offer-filter-panel space-y-4">
          <label className="offer-field max-w-sm">Estado del semáforo
            <select value={color} onChange={event => setFiltros(event.target.value ? { estado: event.target.value } : {}, { replace: true })}>
              <option value="">Todos los estados</option>
              <option value="VERDE">Verde · En buen estado</option>
              <option value="AMARILLO">Amarillo · En mantenimiento</option>
              <option value="ROJO">Rojo · Deteriorado</option>
            </select>
          </label>
          {!consulta && <p className="offer-state" role="status">Cargando escenarios…</p>}
          {consulta?.error && <p className="offer-state offer-state-error" role="alert">{consulta.error}</p>}
          {filas?.length === 0 && <p className="offer-state">No hay escenarios para este filtro.</p>}
          <ul className="divide-y divide-gray-200">
            {filas?.map(escenario => (
              <li key={escenario.id_escenario} className="py-3">
                <Link className="offer-text-link" to={`/escenarios/${escenario.id_escenario}`} state={{ origen: { pathname: '/escenarios', search: filtros.toString() } }}>{escenario.nombre}</Link>
                <div className="mt-2 flex flex-wrap items-center gap-2"><Semaforo estado={escenario.estado_semaforo} /><span>{escenario.ubicacion}</span></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
