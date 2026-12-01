import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'

import Semaforo from '../components/Semaforo'

export default function InformeGeneral() {
  const [consulta, setConsulta] = useState(null)
  useEffect(() => {
    let activa = true
    api.get('/reportes/general')
      .then(({ data }) => { if (activa) setConsulta({ datos: data.data }) })
      .catch(error => { if (activa) setConsulta({ error: error.response?.data?.message || 'No se pudo consultar el informe.' }) })
    return () => { activa = false }
  }, [])

  const datos = consulta?.datos
  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading"><h1>Informe general del programa</h1></header>
        {!consulta && <p className="offer-state" role="status">Cargando informe…</p>}
        {consulta?.error && <p className="offer-state offer-state-error" role="alert">{consulta.error}</p>}
        {datos && (
          <>
            <section className="offer-filter-panel">
              <h2>Disciplinas activas y participación</h2>
              {['DEPORTIVA', 'CULTURAL'].map(categoria => (
                <div key={categoria} className="mt-3">
                  <h3>{categoria === 'DEPORTIVA' ? 'Deportivas' : 'Culturales'}</h3>
                  <ul className="sivec-report-list">{datos.disciplinas.filter(d => d.categoria === categoria).map(d =>
                    <li key={d.id_disciplina}>{d.nombre} · {d.inscripciones} inscritos de {d.cupo_maximo} cupos</li>
                  )}</ul>
                </div>
              ))}
            </section>
            <section className="offer-filter-panel">
              <h2>Escenarios por semáforo</h2>
              <ul className="sivec-report-list">{datos.escenarios.map(e => <li key={e.id_escenario}><span className="mr-2">{e.nombre}</span><Semaforo estado={e.estado_semaforo} /></li>)}</ul>
            </section>
            <section className="offer-filter-panel">
              <h2>Entrenadores activos</h2>
              <ul className="sivec-report-list">{datos.entrenadores.map(e => <li key={e.id_persona}>{e.nombre_completo} · {e.deportes || 'Sin disciplinas'}</li>)}</ul>
            </section>
            <section className="offer-filter-panel">
              <h2>Deportistas por disciplina</h2>
              {[...new Map(datos.inscritos.map(i => [i.id_disciplina, i.disciplina]))].map(([id, nombre]) => (
                <div key={id} className="mt-3">
                  <h3>{nombre}</h3>
                  <ul className="sivec-report-list">{datos.inscritos.filter(i => i.id_disciplina === id).map(i => <li key={i.id_persona}><Link className="offer-text-link" to={`/agenda?deportista=${i.id_persona}&id_disciplina=${id}`}>{i.nombre_completo}</Link></li>)}</ul>
                </div>
              ))}
              {!datos.inscritos.length && <p className="offer-state">No hay inscripciones activas.</p>}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
