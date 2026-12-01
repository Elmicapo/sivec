import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { HistoricoVeedurias } from './PanelCMJ'
import RevisionCMJ from '../components/RevisionCMJ'
import api from '../services/api'

const ruta = '/reportes/historico-veedurias'

export default function HistoricoReportes() {
  const { usuario } = useAuth()
  const [parametros, setParametros] = useSearchParams()
  const esCmj = usuario.rol === 'CMJ'
  const autorizado = esCmj || usuario.rol === 'ADMINISTRATIVO'
  const q = parametros.get('q') || ''
  const [busqueda, setBusqueda] = useState(q)
  const [detalle, setDetalle] = useState(null)
  const consultar = useCallback(() => api.get(ruta, { params: { q } }), [q])

  const controles = exportar => (
    <form className="sivec-filter-bar" onSubmit={event => {
      event.preventDefault()
      setParametros(busqueda.trim() ? { q: busqueda.trim() } : {}, { replace: true })
    }}>
      <label className="offer-field">Buscar reportes
        <input className="sivec-input" type="search" maxLength={120} value={busqueda}
          onChange={event => setBusqueda(event.target.value)} placeholder="Escenario, referencia o estado" />
      </label>
      <button className="sivec-button sivec-button-primary">Buscar</button>
      {exportar}
    </form>
  )

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading">
          <h1>{esCmj ? 'Consultar reportes ciudadanos' : 'Histórico de reportes'}</h1>
        </header>
        {autorizado ? (
          <HistoricoVeedurias key={q} consultar={consultar} controles={esCmj ? controles : undefined}
            filtros={{ q }} rutaExportacion={esCmj ? ruta + '/exportar' : undefined}
            abrir={esCmj ? setDetalle : undefined} />
        ) : (
          <section className="offer-filter-panel space-y-4">
            <p>El histórico está disponible para el CMJ y usuarios administrativos.</p>
            <Link className="offer-button offer-button-primary" to="/seguimiento">Consultar mi reporte con un código</Link>
          </section>
        )}
        {detalle && esCmj && <RevisionCMJ tipo="consulta" item={detalle} cerrar={() => setDetalle(null)} />}
      </div>
    </main>
  )
}
