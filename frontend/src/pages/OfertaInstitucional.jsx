import { Link, useSearchParams } from 'react-router-dom'
import RegresoPanel from '../components/RegresoPanel'

export default function OfertaInstitucional() {
  const [filtros] = useSearchParams()
  const origen = filtros.get('desde') === 'panel' ? 'panel' : 'oferta'

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading">
          <RegresoPanel alternativa="/" etiqueta="Volver a Inicio" />
          <h1>Oferta institucional</h1>
          <p>Consulta las actividades disponibles y sus horarios.</p>
        </header>
        <div className="sivec-panel-grid">
          <Link className="sivec-card sivec-panel-link" to={`/disciplinas?desde=${origen}`}><strong>Disciplinas</strong><span aria-hidden="true">→</span></Link>
          <Link className="sivec-card sivec-panel-link" to={`/agenda?desde=${origen}`}><strong>Cronograma</strong><span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </main>
  )
}
