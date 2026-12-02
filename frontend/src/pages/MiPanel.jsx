import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const seguimiento = ['/seguimiento', 'Seguimiento', 'Consulta un reporte con su código.']
const reportar = ['/reportar', 'Reportar un escenario', 'Envía una observación ciudadana sobre su estado.']
const agenda = ['/agenda?desde=panel', 'Agenda pública', 'Consulta horarios por disciplina, escenario o entrenador.']
const historico = ['/historico-reportes', 'Histórico de veeduría', 'Consulta reportes y decisiones registradas.']

const PANELES = {
  ADMINISTRATIVO: {
    titulo: 'Administración',
    grupos: [
      ['Oferta municipal', [
        ['/admin/escenarios', 'Escenarios', 'Busca, registra y actualiza escenarios.'],
        ['/admin', 'Administrar oferta', 'Gestiona disciplinas, cupos y disponibilidad.'],
        ['/cronogramas', 'Cronogramas', 'Organiza los horarios de la oferta.'],
        ['/oferta?desde=panel', 'Oferta institucional', 'Consulta la oferta deportiva y cultural publicada.'],
        ['/disciplinas', 'Disciplinas', 'Explora el catálogo completo.']
      ]],
      ['Gestión y seguimiento', [
        ['/admin/informes', 'Informes', 'Filtra y descarga los resultados del programa.'],
        ['/entrenadores', 'Entrenadores', 'Consulta el directorio y sus horarios.'],
        ['/admin/solicitudes-entrenadores', 'Vinculación de entrenadores', 'Revisa solicitudes de vinculación.'],
        seguimiento, historico, reportar, agenda,
        ['/admin/prueba-latencia', 'Prueba de latencia', 'Ejecuta una medición desde tu dispositivo.']
      ]]
    ]
  },
  CMJ: {
    titulo: 'Consejo Municipal de Juventud',
    grupos: [
      ['Veeduría ciudadana', [
        ['/cmj', 'Veeduría', 'Revisa reportes, propuestas y casos por oficializar.'],
        ['/historico-reportes', 'Consultar reportes ciudadanos', 'Busca reportes y abre su detalle.'], seguimiento, reportar
      ]],
      ['Consulta pública', [agenda, ['/escenarios', 'Escenarios', 'Consulta el mapa y las fichas de los escenarios.']]]
    ]
  },
  ENTRENADOR: {
    titulo: 'Entrenador',
    grupos: [
      ['Agenda y deportistas', [
        ['/entrenador', 'Resumen del entrenador', 'Consulta tu agenda y los deportistas inscritos.'],
        ['/entrenador/agenda', 'Administrar mi agenda', 'Programa horarios para tus disciplinas.'],
        ['/entrenador/solicitudes', 'Mis solicitudes', 'Solicita vinculación a una disciplina.']
      ]],
      ['Consulta pública', [agenda, seguimiento, reportar]]
    ]
  },
  DEPORTISTA: {
    titulo: 'Deportista',
    grupos: [
      ['Mi actividad', [
        ['/deportista', 'Mi historial', 'Consulta tus inscripciones.'],
        ['/agenda?deportista=mi-agenda&desde=panel', 'Mi agenda', 'Consulta los horarios de tus inscripciones activas.'],
        ['/disciplinas', 'Disciplinas', 'Explora la oferta e inscríbete.'],
        ['/entrenadores', 'Entrenadores', 'Busca profesores y consulta sus horarios.']
      ]],
      ['Consulta pública', [agenda, seguimiento, reportar]]
    ]
  }
}

export default function MiPanel() {
  const { usuario } = useAuth()
  const panel = PANELES[usuario?.rol]
  return (
    <main className="offer-page">
      <div className="offer-container sivec-panel-shell space-y-6">
        <header className="offer-page-heading">
          <Link className="sivec-button sivec-button-secondary mb-3" to="/">← Volver a Inicio</Link>
          <h1>Mi panel</h1>
          {panel && <p>{panel.titulo}{usuario.nombre && ` · ${usuario.nombre}`}</p>}
        </header>
        {!panel && <p className="offer-state">Tu perfil no tiene herramientas asignadas.</p>}
        {panel?.grupos.map(([titulo, enlaces]) => (
          <section key={titulo} className={titulo === 'Oferta municipal' ? 'sivec-panel-offer space-y-3' : 'space-y-3'}>
            <h2 className="sivec-panel-section-title">{titulo}</h2>
            <div className="sivec-panel-grid">
              {enlaces.map(([ruta, etiqueta, detalle]) => (
                <Link className="sivec-card sivec-panel-link" key={ruta} to={ruta}>
                  <div><strong>{etiqueta}</strong><p>{detalle}</p></div>
                  <span aria-hidden="true">→</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
