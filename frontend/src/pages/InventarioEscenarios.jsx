import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getEscenarios, getMapaEscenarios } from '../services/veeduriaService'
import Semaforo from '../components/Semaforo'

const MapaEscenarios = lazy(() => import('../components/MapaEscenarios'))
const FILTROS = [
  ['', 'Todos'],
  ['VERDE', 'Buen estado'],
  ['AMARILLO', 'En mantenimiento'],
  ['ROJO', 'Deteriorado']
]

function coordenadasValidas({ latitud, longitud }) {
  if (latitud == null || longitud == null || !String(latitud).trim() || !String(longitud).trim()) return false
  const lat = Number(latitud)
  const lng = Number(longitud)
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)
}

export default function InventarioEscenarios() {
  const [consulta, setConsulta] = useState(null)
  const [reintento, setReintento] = useState(0)
  const [color, setColor] = useState('')
  const [seleccion, setSeleccion] = useState(null)

  useEffect(() => {
    let activa = true
    getMapaEscenarios()
      .catch(() => getEscenarios().then(respuesta => ({ ...respuesta, mapaNoDisponible: true })))
      .then(({ data, mapaNoDisponible }) => {
        if (activa) setConsulta({ filas: data.data, mapaNoDisponible })
      })
      .catch(() => { if (activa) setConsulta({ error: 'No se pudo cargar el inventario de escenarios.' }) })
    return () => { activa = false }
  }, [reintento])

  const visibles = useMemo(() => (consulta?.filas || []).filter(escenario => !color || escenario.estado_semaforo === color), [consulta, color])
  const mapaDisponible = consulta?.filas && !consulta.mapaNoDisponible
  const puntos = useMemo(() => mapaDisponible ? visibles.filter(coordenadasValidas) : [], [mapaDisponible, visibles])
  const seleccionado = puntos.find(escenario => escenario.id_escenario === seleccion)
  const total = consulta?.filas?.length || 0

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading" id="mapa-escenarios">
          <h1>Escenarios de Apartadó</h1>
          <p>Ubica los escenarios deportivos y culturales y consulta su estado oficial.</p>
        </header>
        {!consulta && <p className="offer-state" role="status">Cargando escenarios…</p>}
        {consulta?.error && <div className="offer-state offer-state-error">
          <p role="alert">{consulta.error}</p>
          <button type="button" className="sivec-button sivec-button-secondary mt-3" onClick={() => { setConsulta(null); setReintento(valor => valor + 1) }}>Reintentar</button>
        </div>}
        {consulta?.filas && <>
          <div className="sivec-map-filters" role="group" aria-label="Filtrar por estado del escenario">
            {FILTROS.map(([estado, etiqueta]) => (
              <button key={estado || 'todos'} type="button" aria-pressed={color === estado}
                className={`sivec-button sivec-button-${color === estado ? 'primary' : 'secondary'}`}
                onClick={() => { setColor(estado); setSeleccion(null) }}>
                {etiqueta}
                <span className="sivec-map-count">{estado ? consulta.filas.filter(fila => fila.estado_semaforo === estado).length : total}</span>
              </button>
            ))}
          </div>
          <p className="text-sm" role="status">{visibles.length} de {total} escenarios · {puntos.length} con ubicación en el mapa</p>
          <div className="sivec-map-layout">
            <section className="sivec-card sivec-map-panel" aria-labelledby="titulo-mapa">
              <h2 id="titulo-mapa" className="text-lg font-bold">Mapa de escenarios</h2>
              {consulta.mapaNoDisponible ? <p className="offer-state">El mapa no está disponible. Consulta el listado de escenarios.</p>
                : <>
                    <ul className="sivec-map-legend" aria-label="Leyenda del semáforo">
                      {FILTROS.slice(1).map(([estado, etiqueta]) => (
                        <li key={estado}><span aria-hidden="true" className={`sivec-map-dot sivec-map-pin-${estado.toLowerCase()}`} />{etiqueta}</li>
                      ))}
                    </ul>
                    <Suspense fallback={<p className="offer-state" role="status">Cargando mapa…</p>}>
                      <MapaEscenarios puntos={puntos} seleccionado={seleccionado?.id_escenario} elegir={setSeleccion} />
                    </Suspense>
                    {!puntos.length && <p className="text-sm">Esta selección no tiene ubicaciones registradas en el mapa.</p>}
                  </>}
              {seleccionado && <div className="sivec-map-selection" aria-live="polite">
                <strong>{seleccionado.nombre}</strong>
                <Semaforo estado={seleccionado.estado_semaforo} />
                <Link className="offer-text-link" to={`/escenarios/${seleccionado.id_escenario}`}>Ver ficha e histórico</Link>
              </div>}
            </section>
            <section className="sivec-card sivec-map-inventory" aria-labelledby="titulo-listado-mapa">
              <h2 id="titulo-listado-mapa" className="text-lg font-bold">Listado de escenarios</h2>
              {!visibles.length && <p className="offer-state">No hay escenarios para este filtro.</p>}
              <ul className="sivec-map-list">
                {visibles.map(escenario => (
                  <li key={escenario.id_escenario} className={seleccion === escenario.id_escenario ? 'sivec-map-item-selected' : ''}>
                    <Link className="offer-text-link" to={`/escenarios/${escenario.id_escenario}`}>{escenario.nombre}</Link>
                    <p className="text-sm">{[escenario.tipo, escenario.ubicacion].filter(Boolean).join(' · ')}</p>
                    <div className="flex flex-wrap items-center gap-2"><Semaforo estado={escenario.estado_semaforo} />
                      {mapaDisponible && coordenadasValidas(escenario) ? <button type="button" className="offer-table-action"
                        aria-label={`Ubicar ${escenario.nombre} en el mapa`} aria-pressed={seleccion === escenario.id_escenario}
                        onClick={() => {
                          setSeleccion(escenario.id_escenario)
                          document.getElementById('titulo-mapa')?.scrollIntoView({ block: 'nearest' })
                        }}>Ubicar en el mapa</button>
                        : !consulta.mapaNoDisponible && <span className="text-xs">Ubicación en mapa pendiente</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>}
      </div>
    </main>
  )
}
