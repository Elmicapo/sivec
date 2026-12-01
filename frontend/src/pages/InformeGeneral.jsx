import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'

import BotonExportar from '../components/BotonExportar'
import Semaforo from '../components/Semaforo'

const SECCIONES = {
  todas: 'Todas las secciones',
  disciplinas: 'Disciplinas activas',
  escenarios: 'Escenarios',
  entrenadores: 'Entrenadores',
  inscritos: 'Inscripciones activas'
}

export default function InformeGeneral() {
  const [borrador, setBorrador] = useState({ q: '', seccion: 'todas' })
  const [filtros, setFiltros] = useState(borrador)
  const [reintento, setReintento] = useState(0)
  const [consulta, setConsulta] = useState(null)
  useEffect(() => {
    let activa = true
    api.get('/reportes/general', { params: filtros })
      .then(({ data }) => { if (activa) setConsulta({ datos: data.data }) })
      .catch(error => { if (activa) setConsulta({ error: error.response?.data?.message || 'No se pudo consultar el informe.' }) })
    return () => { activa = false }
  }, [filtros, reintento])

  const datos = consulta?.datos
  const hayResultados = datos && Object.values(datos).some(filas => filas.length)
  const aplicar = valores => {
    setConsulta(null)
    setFiltros({ ...valores, q: valores.q.trim() })
  }
  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading"><h1>Informe general del programa</h1></header>
        <form className="sivec-card sivec-filter-bar" onSubmit={event => { event.preventDefault(); aplicar(borrador) }}>
          <label className="offer-field">Buscar
            <input type="search" className="sivec-input" maxLength={120} value={borrador.q}
              onChange={event => setBorrador({ ...borrador, q: event.target.value })} placeholder="Nombre, disciplina o estado" />
          </label>
          <label className="offer-field">Sección
            <select className="sivec-input" value={borrador.seccion} onChange={event => setBorrador({ ...borrador, seccion: event.target.value })}>
              {Object.entries(SECCIONES).map(([valor, titulo]) => <option value={valor} key={valor}>{titulo}</option>)}
            </select>
          </label>
          <button className="sivec-button sivec-button-primary">Aplicar filtros</button>
          {(filtros.q || filtros.seccion !== 'todas') && <button type="button" className="sivec-button sivec-button-secondary"
            onClick={() => { const inicial = { q: '', seccion: 'todas' }; setBorrador(inicial); aplicar(inicial) }}>Limpiar</button>}
        </form>
        {!consulta && <p className="offer-state" role="status">Cargando informe…</p>}
        {consulta?.error && <div className="offer-state offer-state-error">
          <p role="alert">{consulta.error}</p>
          <button type="button" className="sivec-button sivec-button-secondary mt-2"
            onClick={() => { setConsulta(null); setReintento(valor => valor + 1) }}>Reintentar</button>
        </div>}
        {datos && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="text-sm">Filtro aplicado: {SECCIONES[filtros.seccion]}{filtros.q && ` · «${filtros.q}»`}</p>
              <BotonExportar key={JSON.stringify(filtros)} ruta="/reportes/general/exportar" filtros={filtros} disabled={!hayResultados} />
            </div>
            <dl className="sivec-module-metrics">
              {Object.entries(datos).map(([seccion, filas]) =>
                <div key={seccion} className="sivec-card"><dt>{SECCIONES[seccion]}</dt><dd>{filas.length}</dd></div>)}
            </dl>
            {!hayResultados && <p className="offer-state" role="status">No hay resultados para los filtros aplicados.</p>}
            {datos.disciplinas?.length > 0 && <section className="offer-filter-panel">
              <h2 className="text-lg font-bold text-[var(--color-primary)]">Disciplinas activas y participación</h2>
              {['DEPORTIVA', 'CULTURAL'].filter(categoria => datos.disciplinas.some(d => d.categoria === categoria)).map(categoria => (
                <div key={categoria} className="mt-3">
                  <h3 className="font-semibold">{categoria === 'DEPORTIVA' ? 'Deportivas' : 'Culturales'}</h3>
                  <ul className="sivec-report-list">{datos.disciplinas.filter(d => d.categoria === categoria).map(d =>
                    <li key={d.id_disciplina}>{d.nombre} · {d.inscripciones} inscritos de {d.cupo_maximo} cupos</li>
                  )}</ul>
                </div>
              ))}
            </section>}
            {datos.escenarios?.length > 0 && <section className="offer-filter-panel">
              <h2 className="text-lg font-bold text-[var(--color-primary)]">Escenarios por semáforo</h2>
              <ul className="sivec-report-list">{datos.escenarios.map(e => <li key={e.id_escenario}><span className="mr-2">{e.nombre}</span><Semaforo estado={e.estado_semaforo} /></li>)}</ul>
            </section>}
            {datos.entrenadores?.length > 0 && <section className="offer-filter-panel">
              <h2 className="text-lg font-bold text-[var(--color-primary)]">Entrenadores activos</h2>
              <ul className="sivec-report-list">{datos.entrenadores.map(e => <li key={e.id_persona}>{e.nombre_completo} · {e.deportes || 'Sin disciplinas'}</li>)}</ul>
            </section>}
            {datos.inscritos?.length > 0 && <section className="offer-filter-panel">
              <h2 className="text-lg font-bold text-[var(--color-primary)]">Deportistas por disciplina</h2>
              {[...new Map(datos.inscritos.map(i => [i.id_disciplina, i.disciplina]))].map(([id, nombre]) => (
                <div key={id} className="mt-3">
                  <h3 className="font-semibold">{nombre}</h3>
                  <ul className="sivec-report-list">{datos.inscritos.filter(i => i.id_disciplina === id).map(i => <li key={i.id_persona}><Link className="offer-text-link" to={`/agenda?deportista=${i.id_persona}&id_disciplina=${id}`}>{i.nombre_completo}</Link></li>)}</ul>
                </div>
              ))}
            </section>}
          </>
        )}
      </div>
    </main>
  )
}
