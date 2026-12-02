import { useEffect, useState } from 'react'
import api from '../services/api'
import BotonExportar from '../components/BotonExportar'
import Semaforo from '../components/Semaforo'

const exportar = '/reportes/general/exportar'

export default function InformeGeneral() {
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState({ q: '' })
  const [consulta, setConsulta] = useState(null)

  useEffect(() => {
    let activo = true
    api.get('/reportes/general', { params: filtros })
      .then(({ data }) => { if (activo) setConsulta({ tablas: data.tablas }) })
      .catch(error => { if (activo) setConsulta({ error: error.response?.data?.message || 'No se pudo consultar el informe.' }) })
    return () => { activo = false }
  }, [filtros])

  const tablas = Object.entries(consulta?.tablas || {})
  const hayResultados = tablas.some(([, tabla]) => tabla.filas.length)
  const aplicar = q => {
    setConsulta(null)
    setFiltros({ q })
  }

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading"><h1>Informe general del programa</h1></header>
        <form className="sivec-card sivec-filter-bar" onSubmit={event => { event.preventDefault(); aplicar(busqueda.trim()) }}>
          <label className="offer-field">Buscar
            <input type="search" className="sivec-input" maxLength={120} value={busqueda}
              onChange={event => setBusqueda(event.target.value)} placeholder="Nombre, disciplina o estado" />
          </label>
          <button className="sivec-button sivec-button-primary">Aplicar filtros</button>
          {filtros.q && <button type="button" className="sivec-button sivec-button-secondary"
            onClick={() => { setBusqueda(''); aplicar('') }}>Limpiar</button>}
          <BotonExportar key={filtros.q} ruta={exportar} filtros={filtros} formato="pdf" disabled={!hayResultados} />
        </form>
        {filtros.q && <p className="text-sm" role="status">Filtro aplicado: «{filtros.q}»</p>}
        {!consulta && <p className="offer-state" role="status">Cargando informe…</p>}
        {consulta?.error && <div className="offer-state offer-state-error">
          <p role="alert">{consulta.error}</p>
          <button type="button" className="sivec-button sivec-button-secondary mt-2" onClick={() => aplicar(filtros.q)}>Reintentar</button>
        </div>}
        {tablas.map(([clave, tabla]) => (
          <section className="sivec-card space-y-3" key={clave} aria-labelledby={`informe-${clave}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="sivec-panel-section-title" id={`informe-${clave}`}>{tabla.titulo}</h2>
                <p className="text-sm">{tabla.filas.length} registros</p></div>
              <BotonExportar key={filtros.q} ruta={exportar} filtros={{ ...filtros, seccion: clave }} disabled={!tabla.filas.length} />
            </div>
            {tabla.filas.length ? <div className="sivec-table-container" tabIndex={0} role="region" aria-labelledby={`informe-${clave}`}>
              <table className="sivec-table">
                <thead><tr>{tabla.columnas.map(columna => <th scope="col" key={columna}>{columna}</th>)}</tr></thead>
                <tbody>{tabla.filas.map((fila, indice) => <tr key={indice}>
                  {fila.map((dato, i) => <td key={tabla.columnas[i]}>
                    {clave === 'escenarios' && i === 0 && dato !== 'Sin clasificación' ? <Semaforo estado={dato} /> : dato}
                  </td>)}
                </tr>)}</tbody>
              </table>
            </div> : <p className="offer-state">No hay resultados para esta tabla.</p>}
          </section>
        ))}
      </div>
    </main>
  )
}
