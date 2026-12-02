import RegresoPanel from '../components/RegresoPanel'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getEscenarios, getMapaEscenarios } from '../services/veeduriaService'
import Semaforo from '../components/Semaforo'
import inventarioPreliminar from '../data/inventarioPreliminarApartado.json'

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

function territorioDe(escenario) {
  if (escenario.zona === 'URBANA') return ['URBANA', escenario.comuna || escenario.barrio]
  if (escenario.zona === 'RURAL') return ['RURAL', escenario.corregimiento]
  return ['SIN_ZONA', null]
}

const ZONAS = { URBANA: 'Zona urbana', RURAL: 'Zona rural', SIN_ZONA: 'Sin territorio asignado' }

const normalizarNombre = valor => (valor || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function agruparLocalidades(filas) {
  const grupos = new Map()
  for (const escenario of filas) {
    const nombre = escenario.zona === 'URBANA'
      ? [escenario.comuna, escenario.barrio].filter(Boolean).join(' · ')
      : escenario.zona === 'RURAL'
        ? [escenario.corregimiento, escenario.localidad_rural].filter(Boolean).join(' · ')
        : escenario.barrio || escenario.sector || ''
    if (!grupos.has(nombre)) grupos.set(nombre, [])
    grupos.get(nombre).push(escenario)
  }
  return [...grupos].sort(([a], [b]) => a.localeCompare(b, 'es'))
}

function ListaEscenarios({ visibles, mapaDisponible, seleccion, setSeleccion, origen }) {
  const grupos = Object.entries(ZONAS).map(([id, titulo]) => ({
    id, titulo, filas: visibles.filter(escenario => territorioDe(escenario)[0] === id)
  }))
  return <>
    {!visibles.length && <p className="offer-state">No hay escenarios para estos filtros.</p>}
    <div className="sivec-map-list">
      {grupos.filter(grupo => grupo.filas.length).map(grupo => (
        <section key={grupo.id} className="sivec-map-zone">
          <h3>{grupo.titulo} <span>{grupo.filas.length}</span></h3>
          {agruparLocalidades(grupo.filas).map(([nombre, filas]) => <div key={nombre}>
            {nombre && <h4 className="px-3 py-2 text-xs font-bold">{nombre}</h4>}
            <ul>{filas.map(escenario => (
            <li key={escenario.id_escenario} className={seleccion === escenario.id_escenario ? 'sivec-map-item-selected' : ''}>
              {escenario.preliminar ? <strong>{escenario.nombre}</strong>
                : <Link className="offer-text-link" to={`/escenarios/${escenario.id_escenario}`} state={{ origen }}>{escenario.nombre}</Link>}
              <p className="text-sm">{[escenario.tipo, escenario.ubicacion, escenario.complejo].filter((dato, i, datos) => dato && datos.indexOf(dato) === i).join(' · ')}</p>
              <div className="flex flex-wrap items-center gap-2">
                {escenario.preliminar
                  ? <span className="sivec-status sivec-status-neutral">{escenario.revisionAdicional ? 'Requiere verificación adicional' : 'Pendiente de validación institucional'}</span>
                  : <Semaforo estado={escenario.estado_semaforo} />}
                {mapaDisponible && coordenadasValidas(escenario) ? <button type="button" className="offer-table-action"
                  aria-label={`Ubicar ${escenario.nombre} en el mapa`} aria-pressed={seleccion === escenario.id_escenario}
                  onClick={() => {
                    setSeleccion(escenario.id_escenario)
                    document.getElementById('titulo-mapa')?.scrollIntoView({ block: 'nearest' })
                  }}>Ubicar en el mapa</button>
                  : <span className="text-xs">Sin ubicación en el mapa</span>}
              </div>
            </li>
          ))}</ul>
          </div>)}
        </section>
      ))}
    </div>
  </>
}

export function MapaPublico({ enInicio = false }) {
  const [parametros] = useSearchParams()
  const [mostrarCalles, setMostrarCalles] = useState(false)
  const [busqueda, setBusqueda] = useState(() => parametros.get('q') || '')
  const [consulta, setConsulta] = useState(null)
  const [reintento, setReintento] = useState(0)
  const [color, setColor] = useState(() => FILTROS.find(([id]) => id === parametros.get('estado'))?.[0] || '')
  const [zona, setZona] = useState(() => Object.keys(ZONAS).find(id => id === parametros.get('zona')) || '')
  const [territorio, setTerritorio] = useState(() => parametros.get('territorio') || '')
  const [listaAbierta, setListaAbierta] = useState(false)
  const [escritorio, setEscritorio] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(min-width: 900px)')
    const actualizar = event => setEscritorio(event.matches)
    media.addEventListener('change', actualizar)
    return () => media.removeEventListener('change', actualizar)
  }, [])
  const [seleccion, setSeleccion] = useState(null)

  useEffect(() => {
    let activa = true
    getMapaEscenarios()
      .catch(() => getEscenarios().then(respuesta => ({ ...respuesta, mapaNoDisponible: true })))
      .then(({ data, mapaNoDisponible }) => {
        if (activa) setConsulta({ filas: data.data, mapaNoDisponible })
      })
      .catch(() => { if (activa) setConsulta({ error: 'No se pudo consultar el inventario registrado en SIVEC. Puedes consultar las referencias preliminares.' }) })
    return () => { activa = false }
  }, [reintento])

  const inventario = useMemo(() => {
    const registrados = consulta?.filas || []
    const nombresRegistrados = new Set(registrados.map(escenario => normalizarNombre(escenario.nombre.trim())))
    return [
      ...registrados,
      ...inventarioPreliminar.filter(escenario => !nombresRegistrados.has(normalizarNombre(escenario.nombre)))
    ]
  }, [consulta])
  const enZona = useMemo(() => inventario.filter(escenario => !zona || territorioDe(escenario)[0] === zona), [inventario, zona])
  const divisiones = zona && zona !== 'SIN_ZONA' ? [...new Set(enZona.map(escenario => territorioDe(escenario)[1]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')) : []
  const termino = normalizarNombre(busqueda.trim())
  const enTerritorio = useMemo(() => enZona.filter(escenario =>
    (!territorio || territorioDe(escenario)[1] === territorio) &&
    [escenario.nombre, escenario.barrio, escenario.comuna, escenario.corregimiento,
      escenario.localidad_rural, escenario.sector, escenario.complejo, escenario.ubicacion]
      .some(dato => normalizarNombre(dato).includes(termino))
  ), [enZona, territorio, termino])
  const visibles = useMemo(() => enTerritorio.filter(escenario => !color || escenario.estado_semaforo === color), [enTerritorio, color])
  const mapaDisponible = consulta?.filas && !consulta.mapaNoDisponible
  const puntos = useMemo(() => mapaDisponible ? visibles.filter(coordenadasValidas) : [], [mapaDisponible, visibles])
  const seleccionado = visibles.find(escenario => escenario.id_escenario === seleccion)
  const total = enTerritorio.length
  const totalPreliminar = visibles.filter(escenario => escenario.preliminar).length
  const filtrosRegreso = new URLSearchParams(Object.entries({ estado: color, zona, territorio, q: busqueda }).filter(([, valor]) => valor))
  const origen = { pathname: enInicio ? '/' : '/escenarios', search: filtrosRegreso.toString(), hash: '#mapa-escenarios' }
  const Encabezado = enInicio ? 'h2' : 'h1'

  return (
    <section className={`offer-container sivec-map-module space-y-4${enInicio ? ' sivec-map-module-dark' : ''}`} id="mapa-escenarios" aria-labelledby="titulo-mapa-publico">
        <header className="offer-page-heading sivec-map-header">
          <div>
            <Encabezado id="titulo-mapa-publico">Escenarios de Apartadó</Encabezado>
            <p>Consulta el estado oficial y la ubicación de los escenarios.</p>
          </div>
          <Link className="sivec-button sivec-button-primary" to="/reportar">Reportar un escenario</Link>
        </header>
        {!consulta && <p className="offer-state" role="status">Cargando escenarios…</p>}
        {consulta?.error && <div className="offer-state offer-state-error">
          <p role="alert">{consulta.error}</p>
          <button type="button" className="sivec-button sivec-button-secondary mt-3" onClick={() => { setConsulta(null); setReintento(valor => valor + 1) }}>Reintentar</button>
        </div>}
        <div className="sivec-map-territorio">
          <label className="offer-field">Buscar por nombre o ubicación
            <input className="sivec-input" type="search" value={busqueda} maxLength={120}
              onChange={event => { setBusqueda(event.target.value); setSeleccion(null) }} />
          </label>
          <label className="offer-field">Zona
            <select className="sivec-input" aria-label="Zona" value={zona} onChange={event => {
              setZona(event.target.value); setTerritorio(''); setSeleccion(null)
            }}>
              <option value="">Todo Apartadó</option>
              {Object.entries(ZONAS).map(([id, etiqueta]) => <option key={id} value={id}>{etiqueta}</option>)}
            </select>
          </label>
          {divisiones.length > 0 && <label className="offer-field">{zona === 'URBANA' ? 'Comuna o barrio' : 'Corregimiento'}
            <select className="sivec-input" aria-label={zona === 'URBANA' ? 'Comuna o barrio' : 'Corregimiento'} value={territorio} onChange={event => { setTerritorio(event.target.value); setSeleccion(null) }}>
              <option value="">Todos</option>
              {divisiones.map(nombre => <option key={nombre}>{nombre}</option>)}
            </select>
          </label>}
        </div>
        <div className="sivec-map-filters" role="group" aria-label="Filtrar por estado del escenario">
          {FILTROS.map(([estado, etiqueta]) => (
            <button key={estado || 'todos'} type="button" aria-pressed={color === estado}
              className={`sivec-button sivec-button-${color === estado ? 'primary' : 'secondary'}`}
              onClick={() => { setColor(estado); setSeleccion(null) }}>
              {etiqueta}
              <span className="sivec-map-count">{estado ? enTerritorio.filter(fila => fila.estado_semaforo === estado).length : total}</span>
            </button>
          ))}
        </div>
        <p className="text-sm" role="status">{visibles.length} de {total} registros · {totalPreliminar} preliminares · {puntos.length} con ubicación en el mapa</p>
        <p className="text-sm">El inventario preliminar se basa en el documento compartido, que cita el Plan de Desarrollo de Apartadó 2020–2023. Los registros adicionales requieren confirmar su ubicación, administración y posibles duplicidades con el IMDER.</p>
        <div className="sivec-map-layout">
          <section className="sivec-card sivec-map-panel" aria-labelledby="titulo-mapa">
            <h2 id="titulo-mapa" className="text-lg font-bold">Mapa de escenarios</h2>
            {!mapaDisponible ? <p className="offer-state">El mapa no está disponible. Consulta el listado de escenarios.</p>
              : <>
                  <div className="sivec-map-stage">
                  <ul className="sivec-map-legend" aria-label="Leyenda del semáforo">
                    {FILTROS.slice(1).map(([estado, etiqueta]) => (
                      <li key={estado}><span aria-hidden="true" className={`sivec-map-dot sivec-map-pin-${estado.toLowerCase()}`} />{etiqueta}</li>
                    ))}
                  </ul>
                  <Suspense fallback={<p className="offer-state" role="status">Cargando mapa…</p>}>
                    <MapaEscenarios puntos={puntos} seleccionado={seleccionado?.id_escenario} elegir={setSeleccion} mostrarCalles={!enInicio || mostrarCalles} />
                  </Suspense>
                  </div>
                  {enInicio && <button className="sivec-button sivec-button-secondary" type="button"
                    aria-pressed={mostrarCalles} onClick={() => setMostrarCalles(valor => !valor)}>Mostrar calles</button>}
                  {!puntos.length && <p className="text-sm">Esta selección no tiene ubicaciones registradas en el mapa.</p>}
                </>}
            {seleccionado && <div className="sivec-map-selection" aria-live="polite">
              <strong>{seleccionado.nombre}</strong>
              <Semaforo estado={seleccionado.estado_semaforo} />
              <Link className="offer-text-link" to={`/escenarios/${seleccionado.id_escenario}`} state={{ origen }}>Ver ficha e histórico</Link>
            </div>}
          </section>
          <details className="sivec-card sivec-map-inventory" open={escritorio || listaAbierta} onToggle={event => {
            if (!escritorio) setListaAbierta(event.currentTarget.open)
          }}>
            <summary className="text-lg font-bold" tabIndex={escritorio ? -1 : 0} onClick={event => { if (escritorio) event.preventDefault() }}>Listado de escenarios <span>({visibles.length})</span></summary>
            <ListaEscenarios visibles={visibles} mapaDisponible={mapaDisponible} seleccion={seleccion} setSeleccion={setSeleccion} origen={origen} />
          </details>
        </div>
    </section>
  )
}

export default function InventarioEscenarios() {
  return <main className="offer-page"><div className="offer-container"><RegresoPanel /></div><MapaPublico /></main>
}
