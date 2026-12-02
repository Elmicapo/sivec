import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import TablaAgenda from '../components/TablaAgenda'
import { getAgenda } from '../services/entrenadoresService'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

const filtros = [
  ['id_disciplina', 'disciplina', 'Disciplina'],
  ['id_escenario', 'escenario', 'Escenario'],
  ['id_entrenador', 'entrenador', 'Entrenador'],
]

export default function AgendaPublica() {
  const [params, setParams] = useSearchParams()
  const { usuario } = useAuth()
  const { state } = useLocation()
  const idEscenario = params.get('id_escenario')
  const desdePanel = params.get('desde') === 'panel' || params.get('deportista') === 'mi-agenda'
  const volverPanel = Boolean(usuario) && (desdePanel || !idEscenario && params.get('desde') !== 'oferta')
  const regresar = volverPanel ? '/mi-panel' : /^\d+$/.test(idEscenario || '') ? `/escenarios/${idEscenario}` : '/oferta'
  const textoRegreso = volverPanel
    ? (usuario.rol === 'CMJ' ? 'Regresar al panel del CMJ' : 'Regresar a mi panel')
    : regresar.startsWith('/escenarios/') ? 'Volver a la ficha del escenario' : 'Volver a Oferta institucional'
  const solicitante = params.get('deportista')
  const idDeportista = usuario?.rol === 'ADMINISTRATIVO' && solicitante ? solicitante : null
  const miAgenda = usuario?.rol === 'DEPORTISTA' && solicitante === 'mi-agenda'
  const consultaPrivada = miAgenda || Boolean(idDeportista)
  const [consulta, setConsulta] = useState(null)
  const vista = consultaPrivada ? `privada:${usuario.id_persona}:${idDeportista || 'propia'}` : 'publica'
  const resultado = consulta?.vista === vista ? consulta : { cargando: true }

  useEffect(() => {
    let activa = true
    const peticion = consultaPrivada
      ? api.get('/disciplinas/agenda-deportista', { params: { id_deportista: idDeportista } })
      : getAgenda()
    peticion
      .then(({ data }) => { if (activa) setConsulta({ vista, filas: data.data }) })
      .catch(() => { if (activa) setConsulta({ vista, error: 'No se pudo cargar la agenda. Vuelve a intentarlo.' }) })
    return () => { activa = false }
  }, [consultaPrivada, idDeportista, vista])

  const filas = resultado.filas || []
  const disciplinaPropia = miAgenda && params.get('disciplina')
  const visibles = filas.filter(fila => (!disciplinaPropia || fila.disciplina === disciplinaPropia) && filtros.every(([campo]) => !params.get(campo) || String(fila[campo]) === params.get(campo)))

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading">
          <Link className="sivec-button sivec-button-secondary mb-3" to={regresar} state={regresar.startsWith('/escenarios/') ? { origen: state?.origen } : undefined}>
            ← {textoRegreso}
          </Link>
          <h1>{miAgenda ? 'Mi agenda' : 'Agenda pública'}</h1>
          {disciplinaPropia && <p>Disciplina: {disciplinaPropia}</p>}
        </header>
        {usuario?.rol === 'DEPORTISTA' && <label className="flex items-center gap-2">
          <input type="checkbox" checked={miAgenda} onChange={event => {
            const siguientes = new URLSearchParams(params)
            if (event.target.checked) siguientes.set('deportista', 'mi-agenda')
            else { siguientes.delete('deportista'); siguientes.delete('disciplina') }
            setParams(siguientes, { replace: true })
          }} />
          Solo mis inscripciones activas
        </label>}
        {idDeportista && <p>Horarios de las inscripciones activas del deportista seleccionado.</p>}
        <div className="offer-filter-panel offer-filter-grid offer-filter-grid-three">
          {filtros.map(([campo, nombre, etiqueta]) => {
            const opciones = new Map(filas.map(fila => [String(fila[campo]), fila[nombre]]))
            const seleccionado = params.get(campo) || ''
            return (
              <label key={campo} className="offer-field">
                {etiqueta}
                <select value={seleccionado} disabled={resultado.cargando} onChange={event => {
                  const siguientes = new URLSearchParams(params)
                  if (campo === 'id_disciplina') siguientes.delete('disciplina')
                  if (event.target.value) siguientes.set(campo, event.target.value)
                  else siguientes.delete(campo)
                  setParams(siguientes, { replace: true })
                }}>
                  <option value="">Todos</option>
                  {seleccionado && !opciones.has(seleccionado) && <option value={seleccionado}>Selección sin horarios</option>}
                  {[...opciones].sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
                </select>
              </label>
            )
          })}
        </div>
        {resultado.cargando && <p role="status">Cargando horarios…</p>}
        {resultado.error && <p className="offer-notice error" role="alert">{resultado.error}</p>}
        {resultado.filas && <TablaAgenda filas={visibles} vacio="No hay horarios para esta selección." />}
      </div>
    </main>
  )
}
