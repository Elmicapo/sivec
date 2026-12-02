import RegresoPanel from '../components/RegresoPanel'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getEscenarios, getMapaEscenarios } from '../services/veeduriaService'
import Semaforo from '../components/Semaforo'
import inventarioVisitas from '../data/inventarioVisitasApartado.json'

import { COMUNAS, CORREGIMIENTOS } from '../data/territoriosApartado'
const FILTROS = [
  ['', 'Todos'],
  ['VERDE', 'Buen estado'],
  ['AMARILLO', 'Mantenimiento / Regular'],
  ['ROJO', 'Deteriorado / Malo']
]

const ZONAS = { URBANA: 'Zona urbana', RURAL: 'Zona rural', SIN_ZONA: 'Sin territorio asignado' }
const SIN_COMUNA = 'Comuna por confirmar'
const SIN_CORREGIMIENTO = 'Corregimiento por confirmar'
const normalizarNombre = valor => (valor || '').trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const nombresComunas = Object.keys(COMUNAS)
const nombresCorregimientos = Object.keys(CORREGIMIENTOS)

function comunaDelEscenario({ comuna, barrio, preliminar }) {
  if (comuna) {
    const registrada = normalizarNombre(comuna)
    return nombresComunas.find(nombre =>
      [nombre, nombre.split(':')[0], nombre.split(':')[1]].some(alias => normalizarNombre(alias) === registrada)
    ) || comuna
  }
  const nombreBarrio = normalizarNombre(barrio)
  const coincidencias = preliminar && nombreBarrio
    ? nombresComunas.filter(nombre => COMUNAS[nombre].some(valor => normalizarNombre(valor) === nombreBarrio))
    : []
  return coincidencias.length === 1 ? coincidencias[0] : SIN_COMUNA
}

function territorioDe(escenario) {
  if (escenario.zona === 'URBANA') return ['URBANA', comunaDelEscenario(escenario)]
  if (escenario.zona === 'RURAL') {
    const corregimiento = nombresCorregimientos.find(nombre => normalizarNombre(nombre) === normalizarNombre(escenario.corregimiento))
    return ['RURAL', corregimiento || escenario.corregimiento || SIN_CORREGIMIENTO]
  }
  return ['SIN_ZONA', null]
}

const FIGURAS_COMUNAS = [
  { puntos: '210,205 377,205 398,359 294,388 196,374', centro: [299, 298], color: '#67aa90' },
  { puntos: '43,192 71,65 163,31 287,17 384,46 469,89 520,157 444,205 119,205', centro: [278, 116], color: '#88b89f' },
  { puntos: '196,374 294,388 398,359 473,440 418,510 305,552 208,531 111,483', centro: [292, 457], color: '#62a99e' },
  { puntos: '377,205 444,205 520,157 500,260 549,345 492,434 473,440 398,359', centro: [470, 318], color: '#a1b991' }
]
const ESTADOS_VISITA = { Bueno: 'VERDE', Regular: 'AMARILLO', Malo: 'ROJO' }
const estadoParaFiltrar = fila => fila.estado_semaforo || ESTADOS_VISITA[fila.estadoVisita]

function EsquemaTerritorial({ registros, zona, territorio, elegir }) {
  const cantidad = (zonaId, nombre) => registros.filter(fila =>
    fila.zona === zonaId && territorioDe(fila)[1] === nombre).length
  return (
    <div className="sivec-visit-map">
      <ul className="sivec-visit-legend" aria-label="Leyenda del semáforo">
        {FILTROS.slice(1).map(([estado, nombre]) => (
          <li key={estado}><span aria-hidden="true" className={`sivec-map-dot sivec-map-pin-${estado.toLowerCase()}`} />{nombre}</li>
        ))}
      </ul>
      <div className="sivec-visit-shapes" aria-label="Comunas de Apartadó">
        <svg viewBox="0 0 580 575" aria-hidden="true">
          <path d="M43 192 22 288 43 383 111 483 208 531 305 552 418 510 492 434"
            fill="none" stroke="#9bb6ab" strokeOpacity=".36" strokeWidth="3" strokeDasharray="12 11" />
          {FIGURAS_COMUNAS.map(({ puntos, color }, i) => (
            <polygon key={puntos} points={puntos} fill={color} stroke={color}
              className={zona === 'URBANA' && territorio === nombresComunas[i] ? 'is-selected' : undefined}
              onClick={() => elegir('URBANA', nombresComunas[i])} />
          ))}
        </svg>
        {FIGURAS_COMUNAS.map(({ centro: [x, y], color }, i) => (
          <button key={nombresComunas[i]} type="button" className="sivec-visit-map-label"
            aria-label={`${nombresComunas[i]}, ${cantidad('URBANA', nombresComunas[i])} escenarios`}
            aria-pressed={zona === 'URBANA' && territorio === nombresComunas[i]}
            style={{ left: `${x / 5.8}%`, top: `${y / 5.75}%`, '--comuna-color': color }}
            onClick={() => elegir('URBANA', nombresComunas[i])}>C{i + 1} <span>{cantidad('URBANA', nombresComunas[i])}</span></button>
        ))}
      </div>
      <div className="sivec-visit-map-territorios" aria-label="Corregimientos y territorios por confirmar">
        {nombresCorregimientos.map(nombre => (
          <button type="button" key={nombre} aria-pressed={zona === 'RURAL' && territorio === nombre}
            onClick={() => elegir('RURAL', nombre)}>{nombre} <strong>{cantidad('RURAL', nombre)}</strong></button>
        ))}
        {cantidad('URBANA', SIN_COMUNA) > 0 &&
          <button type="button" aria-pressed={zona === 'URBANA' && territorio === SIN_COMUNA}
            onClick={() => elegir('URBANA', SIN_COMUNA)}>{SIN_COMUNA} <strong>{cantidad('URBANA', SIN_COMUNA)}</strong></button>}
        {registros.some(fila => territorioDe(fila)[0] === 'SIN_ZONA') &&
          <button type="button" aria-pressed={zona === 'SIN_ZONA'}
            onClick={() => elegir('SIN_ZONA', '')}>Sin territorio asignado</button>}
      </div>
    </div>
  )
}

function agruparLocalidades(filas) {
  const grupos = new Map()
  for (const escenario of filas) {
    const nombre = escenario.zona === 'URBANA'
      ? [comunaDelEscenario(escenario), escenario.barrio].filter(Boolean).join(' · ')
      : escenario.zona === 'RURAL'
        ? [escenario.corregimiento, escenario.localidad_rural].filter(Boolean).join(' · ')
        : escenario.barrio || escenario.sector || ''
    if (!grupos.has(nombre)) grupos.set(nombre, [])
    grupos.get(nombre).push(escenario)
  }
  return [...grupos].sort(([a], [b]) => a.localeCompare(b, 'es'))
}

function ListaEscenarios({ visibles, origen }) {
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
            <li key={escenario.id_escenario}>
              {escenario.preliminar ? <strong>{escenario.nombre}</strong>
                : <Link className="offer-text-link" to={`/escenarios/${escenario.id_escenario}`} state={{ origen }}>{escenario.nombre}</Link>}
              {escenario.tipo && <p className="text-sm">{[escenario.tipo, escenario.ubicacion].filter(Boolean).join(' · ')}</p>}
              <div className="flex flex-wrap items-center gap-2">
                {!escenario.preliminar && <Semaforo estado={escenario.estado_semaforo} />}
                {escenario.paginaVisita && <span className="sivec-status sivec-status-neutral">
                  Visita · {escenario.estadoVisita || 'Estado sin marcar'} · p. {escenario.paginaVisita}
                </span>}
              </div>
              {escenario.enlaceVisita && <a href={escenario.enlaceVisita} target="_blank" rel="noreferrer"
                className="offer-text-link text-sm">Referencia de ubicación del PDF</a>}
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

  useEffect(() => {
    let activa = true
    getMapaEscenarios()
      .catch(() => getEscenarios())
      .then(({ data }) => {
        if (activa) setConsulta({ filas: data.data })
      })
      .catch(() => { if (activa) setConsulta({ error: 'No se pudo consultar el inventario registrado en SIVEC. Puedes consultar las fichas de visita.' }) })
    return () => { activa = false }
  }, [reintento])

  const inventario = useMemo(() => {
    const registrados = consulta?.filas || []
    const visitasPendientes = new Map(inventarioVisitas.map(fila => [normalizarNombre(fila.nombre), fila]))
    const conVisita = registrados.map(escenario => {
      const clave = normalizarNombre(escenario.nombre)
      const visita = visitasPendientes.get(clave)
      if (!visita) return escenario
      visitasPendientes.delete(clave)
      return {
        ...escenario,
        paginaVisita: visita.paginaVisita,
        estadoVisita: visita.estadoVisita,
        enlaceVisita: visita.enlaceVisita
      }
    })
    return [...conVisita, ...visitasPendientes.values()]
  }, [consulta])
  const enZona = useMemo(() => inventario.filter(escenario => !zona || territorioDe(escenario)[0] === zona), [inventario, zona])
  const divisiones = zona && zona !== 'SIN_ZONA' ? [...new Set(enZona.map(escenario => territorioDe(escenario)[1]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')) : []
  const termino = normalizarNombre(busqueda.trim())
  const enBusqueda = useMemo(() => inventario.filter(escenario =>
    [escenario.nombre, escenario.barrio, territorioDe(escenario)[1], escenario.corregimiento,
      escenario.localidad_rural, escenario.sector, escenario.complejo, escenario.ubicacion]
      .some(dato => normalizarNombre(dato).includes(termino))
  ), [inventario, termino])
  const enTerritorio = enBusqueda.filter(escenario => {
    const [zonaRegistro, territorioRegistro] = territorioDe(escenario)
    return (!zona || zonaRegistro === zona) &&
      (!territorio || territorioRegistro === territorio || escenario.barrio === territorio)
  })
  const visibles = enTerritorio.filter(escenario => !color || estadoParaFiltrar(escenario) === color)
  const registrosEsquema = enBusqueda.filter(escenario => !color || estadoParaFiltrar(escenario) === color)
  const elegirTerritorio = (zonaId, nombre) => {
    const mismaSeleccion = zona === zonaId && territorio === nombre
    setZona(mismaSeleccion ? '' : zonaId)
    setTerritorio(mismaSeleccion ? '' : nombre)
    if (!escritorio) setListaAbierta(true)
  }
  const total = enTerritorio.length
  const totalVisitas = visibles.filter(escenario => escenario.paginaVisita).length
  const filtrosRegreso = new URLSearchParams(Object.entries({ estado: color, zona, territorio, q: busqueda }).filter(([, valor]) => valor))
  const origen = { pathname: enInicio ? '/' : '/escenarios', search: filtrosRegreso.toString(), hash: '#mapa-escenarios' }
  const Encabezado = enInicio ? 'h2' : 'h1'

  return (
    <section className="offer-container sivec-map-module space-y-4 sivec-map-module-dark sivec-visit-module" id="mapa-escenarios" aria-labelledby="titulo-mapa-publico">
        <header className="offer-page-heading sivec-map-header">
          <div>
            <Encabezado id="titulo-mapa-publico">Escenarios de Apartadó</Encabezado>
            <p>Consulta los escenarios por comuna, barrio o corregimiento.</p>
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
              onChange={event => setBusqueda(event.target.value)} />
          </label>
          <label className="offer-field">Zona
            <select className="sivec-input" aria-label="Zona" value={zona} onChange={event => {
              setZona(event.target.value); setTerritorio('')
            }}>
              <option value="">Todo Apartadó</option>
              {Object.entries(ZONAS).map(([id, etiqueta]) => <option key={id} value={id}>{etiqueta}</option>)}
            </select>
          </label>
          {divisiones.length > 0 && <label className="offer-field">{zona === 'URBANA' ? 'Comuna' : 'Corregimiento'}
            <select className="sivec-input" aria-label={zona === 'URBANA' ? 'Comuna' : 'Corregimiento'} value={territorio} onChange={event => setTerritorio(event.target.value)}>
              <option value="">Todos</option>
              {divisiones.map(nombre => <option key={nombre}>{nombre}</option>)}
            </select>
          </label>}
        </div>
        <div className="sivec-map-filters" role="group" aria-label="Filtrar por estado del escenario">
          {FILTROS.map(([estado, etiqueta]) => (
            <button key={estado || 'todos'} type="button" aria-pressed={color === estado}
              className={`sivec-button sivec-button-${color === estado ? 'primary' : 'secondary'}`}
              onClick={() => setColor(estado)}>
              {etiqueta}
              <span className="sivec-map-count">{estado ? enTerritorio.filter(fila => estadoParaFiltrar(fila) === estado).length : total}</span>
            </button>
          ))}
        </div>
        <p className="text-sm" role="status">{visibles.length} de {total} registros · {totalVisitas} fichas de visita</p>
        <p className="text-sm">Fuente documental: «Visita a escenarios deportivos», Municipio de Apartadó. Las valoraciones de visita son referencias del PDF. El semáforo vigente se muestra en los escenarios registrados en SIVEC.</p>
        <div className="sivec-map-layout">
          <section className="sivec-card sivec-map-panel" aria-labelledby="titulo-mapa">
            <h2 id="titulo-mapa" className="text-lg font-bold">Esquema territorial de Apartadó</h2>
            <p className="text-sm">Mapa esquemático. Selecciona una comuna o corregimiento para ver sus escenarios.</p>
            <EsquemaTerritorial registros={registrosEsquema} zona={zona} territorio={territorio} elegir={elegirTerritorio} />
          </section>
          <details className="sivec-card sivec-map-inventory" open={escritorio || listaAbierta} onToggle={event => {
            if (!escritorio) setListaAbierta(event.currentTarget.open)
          }}>
            <summary className="text-lg font-bold" tabIndex={escritorio ? -1 : 0} onClick={event => { if (escritorio) event.preventDefault() }}>Listado de escenarios <span>({visibles.length})</span></summary>
            <ListaEscenarios visibles={visibles} origen={origen} />
          </details>
        </div>
    </section>
  )
}

export default function InventarioEscenarios() {
  return <main className="offer-page"><div className="offer-container"><RegresoPanel /></div><MapaPublico /></main>
}
