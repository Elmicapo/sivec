import { useEffect, useMemo, useRef, useState } from 'react'
import ConfirmarBaja from '../components/ConfirmarBaja'
import { Link } from 'react-router-dom'
import useActualizarLista from '../hooks/useActualizarLista'
import { useAuth } from '../context/AuthContext'
import TablaAgenda from '../components/TablaAgenda'
import { buscarDisciplinas } from '../services/disciplinasService'
import { getEscenarios } from '../services/veeduriaService'
import {
  buscarEntrenadores,
  listarCronogramas,
  crearCronograma,
  actualizarCronograma,
  bajaCronograma,
  listarDisciplinasParaAgenda,
  solicitarVinculacion,
  sugerirEscenariosAgenda
} from '../services/entrenadoresService'

const DIAS = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO']

const VACIO = {
  id_disciplina: '',
  id_escenario: '',
  id_entrenador: '',
  dia_semana: 'LUNES',
  hora_inicio: '',
  hora_fin: '',
  vigencia_desde: '',
  vigencia_hasta: ''
}

export default function Cronogramas() {
  const { usuario } = useAuth()
  const esAdmin = usuario.rol === 'ADMINISTRATIVO'

  const [filas, setFilas] = useState([])
  const [disciplinas, setDisciplinas] = useState([])
  const [escenarios, setEscenarios] = useState([])
  const [entrenadores, setEntrenadores] = useState([])
  const [mostrarSolicitud, setMostrarSolicitud] = useState(false)
  const [estadoCatalogo, setEstadoCatalogo] = useState({ cargando: true })
  const [disciplinaSolicitada, setDisciplinaSolicitada] = useState('')
  const [enviandoSolicitud, setEnviandoSolicitud] = useState(false)
  const [mensajeSolicitud, setMensajeSolicitud] = useState(null)
  const consultaDisciplinas = useRef(0)
  const consultarDisciplinas = esAdmin ? buscarDisciplinas : listarDisciplinasParaAgenda
  const disciplinasParaProgramar = esAdmin ? disciplinas : disciplinas.filter(d => d.vinculacion === 'VINCULADA')
  const opcionesSolicitud = disciplinas.filter(d => d.vinculacion === 'DISPONIBLE')
  const pendientes = disciplinas.filter(d => d.vinculacion === 'PENDIENTE')
  const [form, setForm] = useState(VACIO)
  const [editandoId, setEditandoId] = useState(null)
  const [mensaje, setMensaje] = useState(null)
  const [cargandoFilas, setCargandoFilas] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [bajandoId, setBajandoId] = useState(null)
  const [bajaPendiente, setBajaPendiente] = useState(null)

  const [sugerencia, setSugerencia] = useState(null)
  const { id_disciplina, dia_semana, hora_inicio, hora_fin, vigencia_desde, vigencia_hasta } = form
  const consultaEscenarios = useMemo(() => {
    if (esAdmin || !id_disciplina) return null
    const horarioCompleto = hora_inicio && hora_fin > hora_inicio && vigencia_desde
      && (!vigencia_hasta || vigencia_hasta >= vigencia_desde)
    return horarioCompleto
      ? { id_disciplina, dia_semana, hora_inicio, hora_fin, vigencia_desde, vigencia_hasta, id_cronograma: editandoId }
      : { id_disciplina }
  }, [esAdmin, id_disciplina, dia_semana, hora_inicio, hora_fin, vigencia_desde, vigencia_hasta, editandoId])

  const sugerenciaActual = sugerencia?.consulta === consultaEscenarios ? sugerencia : null
  const escenariosFormulario = esAdmin ? escenarios : sugerenciaActual?.data || []
  const escenarioVerificado = esAdmin || (sugerenciaActual?.horario_verificado && escenariosFormulario.some(
    e => String(e.id_escenario) === String(form.id_escenario) && e.disponible
  ))

  useEffect(() => {
    if (!consultaEscenarios) return
    const peticion = new AbortController()
    sugerirEscenariosAgenda(consultaEscenarios, peticion.signal)
      .then(({ data }) => {
        if (peticion.signal.aborted) return
        const opciones = data.data.filter(e => e.disponible !== false)
        setSugerencia({ ...data, consulta: consultaEscenarios })
        setForm(actual => {
          const sigueDisponible = opciones.some(e => String(e.id_escenario) === String(actual.id_escenario))
          return sigueDisponible ? actual : { ...actual, id_escenario: opciones[0]?.id_escenario ?? '' }
        })
      })
      .catch(error => {
        if (!peticion.signal.aborted) setSugerencia({
          consulta: consultaEscenarios,
          error: error.response?.data?.message || 'No se pudo consultar la disponibilidad de escenarios.'
        })
      })
    return () => peticion.abort()
  }, [consultaEscenarios])

  const cargarFilas = async () => {
    try {
      const res = await listarCronogramas({})
      setFilas(res.data.data)
    } catch {
      setFilas([])
      setMensaje({ tipo: 'error', texto: 'No se pudieron cargar los cronogramas' })
    } finally {
      setCargandoFilas(false)
    }
  }

  useEffect(() => {
    let activo = true
    const cargarListas = async () => {
      const turno = ++consultaDisciplinas.current
      const cargarDisciplinas = consultarDisciplinas()
        .then(({ data }) => {
          if (!activo || turno !== consultaDisciplinas.current) return
          setDisciplinas(data.data)
          setEstadoCatalogo({ cargando: false })
        })
        .catch(error => {
          if (!activo || turno !== consultaDisciplinas.current) return
          setEstadoCatalogo({ error: error.response?.data?.message || 'No se pudo cargar el catálogo de disciplinas.' })
        })
      const cargarEscenarios = esAdmin && getEscenarios()
        .then(({ data }) => { if (activo) setEscenarios(data.data) })
        .catch(() => { if (activo) setMensaje({ tipo: 'error', texto: 'No se pudo cargar la lista de escenarios.' }) })
      const cargarEntrenadores = esAdmin && buscarEntrenadores({})
        .then(({ data }) => { if (activo) setEntrenadores(data.data) })
        .catch(() => { if (activo) setMensaje({ tipo: 'error', texto: 'No se pudo cargar la lista de entrenadores.' }) })
      await Promise.all([cargarDisciplinas, cargarEscenarios, cargarEntrenadores])
    }

    listarCronogramas({})
      .then((res) => {
        if (activo) setFilas(res.data.data)
      })
      .catch(() => {
        if (activo) {
          setFilas([])
          setMensaje({ tipo: 'error', texto: 'No se pudieron cargar los cronogramas' })
        }
      })
      .finally(() => {
        if (activo) setCargandoFilas(false)
      })
    cargarListas()
    return () => {
      activo = false
    }
  }, [esAdmin, consultarDisciplinas])

  useActualizarLista(async () => {
    if (esAdmin || enviandoSolicitud || estadoCatalogo.cargando) return
    const turno = ++consultaDisciplinas.current
    try {
      const { data } = await listarDisciplinasParaAgenda()
      if (turno === consultaDisciplinas.current) {
        setDisciplinas(data.data)
        setEstadoCatalogo({ cargando: false })
      }
    } catch {
      // Se conserva el último catálogo disponible.
    }
  })

  const enviarSolicitud = async event => {
    event.preventDefault()
    if (enviandoSolicitud || !opcionesSolicitud.some(d => String(d.id_disciplina) === disciplinaSolicitada)) return
    setEnviandoSolicitud(true)
    setMensajeSolicitud(null)
    try {
      await solicitarVinculacion(Number(disciplinaSolicitada))
      consultaDisciplinas.current += 1
      setDisciplinas(actuales => actuales.map(d =>
        String(d.id_disciplina) === disciplinaSolicitada ? { ...d, vinculacion: 'PENDIENTE' } : d
      ))
      setDisciplinaSolicitada('')
      setMensajeSolicitud({ tipo: 'ok', texto: 'Solicitud enviada al administrador. Queda pendiente de aprobación.' })
    } catch (error) {
      setMensajeSolicitud({ tipo: 'error', texto: error.response?.data?.message || 'No se pudo enviar la solicitud.' })
    } finally {
      setEnviandoSolicitud(false)
    }
  }

  const cambiar = campo => event => {
    const valor = event.target.value
    setForm(actual => ({
      ...actual,
      ...(!esAdmin && campo === 'id_disciplina' ? { id_escenario: '' } : {}),
      [campo]: valor
    }))
  }

  const guardar = async (e) => {
    e.preventDefault()
    if (!escenarioVerificado) return
    setMensaje(null)
    setGuardando(true)
    try {
      const res = editandoId
        ? await actualizarCronograma(editandoId, form)
        : await crearCronograma(form)
      setMensaje({ tipo: 'ok', texto: res.data.message })
      setForm(VACIO)
      setEditandoId(null)
      setCargandoFilas(true)
      cargarFilas()
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'No se pudo guardar el cronograma' })
    } finally {
      setGuardando(false)
    }
  }

  const editar = (f) => {
    setEditandoId(f.id_cronograma)
    setForm({
      id_disciplina: f.id_disciplina,
      id_escenario: f.id_escenario,
      id_entrenador: f.id_entrenador,
      dia_semana: f.dia_semana,
      hora_inicio: f.hora_inicio.slice(0, 5),
      hora_fin: f.hora_fin.slice(0, 5),
      vigencia_desde: f.vigencia_desde,
      vigencia_hasta: f.vigencia_hasta || ''
    })
    setMensaje(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelar = () => {
    setEditandoId(null)
    setForm(VACIO)
    setMensaje(null)
  }

  const baja = async (f) => {
    setMensaje(null)
    setBajandoId(f.id_cronograma)
    try {
      const res = await bajaCronograma(f.id_cronograma)
      setMensaje({ tipo: 'ok', texto: res.data.message })
      setCargandoFilas(true)
      cargarFilas()
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'No se pudo dar de baja' })
    } finally {
      setBajandoId(null)
    }
  }

  return (
    <main className="offer-page">
      <div className="offer-container">
        <header className="offer-page-heading">
          <span className="offer-eyebrow">SIVEC / Programación</span>
          <h1>
          {esAdmin ? 'Administrar cronogramas' : 'Mi agenda de entrenamientos'}
          </h1>
          <p>Consulta y organiza los horarios publicados para disciplinas y escenarios.</p>
        </header>

        {!esAdmin && (
          <button type="button" className="offer-button offer-button-secondary mb-4"
            aria-expanded={mostrarSolicitud} aria-controls="solicitar-disciplina"
            onClick={() => setMostrarSolicitud(actual => !actual)}>
            {mostrarSolicitud ? 'Cerrar solicitud' : 'Solicitar otra disciplina'}
          </button>
        )}
        {!esAdmin && mostrarSolicitud && (
          <section id="solicitar-disciplina" className="offer-filter-panel mb-4">
            <div className="offer-filter-heading">
              <div>
                <h2>Solicitar otra disciplina</h2>
                <p>Cuando el administrador apruebe la vinculación, podrás programar horarios para esa disciplina.</p>
              </div>
              <Link to="/entrenador/solicitudes" className="offer-text-link">Mis solicitudes</Link>
            </div>
            {estadoCatalogo.cargando && <p role="status">Cargando disciplinas…</p>}
            {estadoCatalogo.error && <p role="alert" className="offer-notice error">{estadoCatalogo.error}</p>}
            {opcionesSolicitud.length > 0 && (
              <form onSubmit={enviarSolicitud} className="space-y-3">
                <label className="offer-field">
                  Disciplina para solicitar
                  <select value={disciplinaSolicitada} disabled={enviandoSolicitud} required
                    onChange={event => setDisciplinaSolicitada(event.target.value)}>
                    <option value="">Selecciona una disciplina</option>
                    {opcionesSolicitud.map(d => <option key={d.id_disciplina} value={d.id_disciplina}>{d.nombre}</option>)}
                  </select>
                </label>
                <button className="offer-button offer-button-primary" disabled={!disciplinaSolicitada || enviandoSolicitud}>
                  {enviandoSolicitud ? 'Enviando…' : 'Enviar solicitud al administrador'}
                </button>
              </form>
            )}
            {pendientes.length > 0 && <p className="mt-3">Pendientes de aprobación: {pendientes.map(d => d.nombre).join(', ')}.</p>}
            {mensajeSolicitud && <p className={`offer-notice ${mensajeSolicitud.tipo}`} role={mensajeSolicitud.tipo === 'error' ? 'alert' : 'status'}>{mensajeSolicitud.texto}</p>}
            {!estadoCatalogo.cargando && !estadoCatalogo.error && !opcionesSolicitud.length && !pendientes.length && <p>No hay disciplinas disponibles para solicitar.</p>}
          </section>
        )}

        <form onSubmit={guardar} className="offer-filter-panel offer-schedule-form">
          <div className="offer-filter-heading">
            <div>
              <h2>{editandoId ? 'Editar horario' : 'Nuevo horario'}</h2>
              <p>Completa los datos del cronograma según la oferta registrada.</p>
            </div>
          </div>

          <div className="offer-filter-grid offer-filter-grid-three">
            <label className="offer-field">
              <span>Disciplina</span>
              <select value={form.id_disciplina} onChange={cambiar('id_disciplina')} required>
                <option value="">Selecciona una disciplina</option>
                {disciplinasParaProgramar.map((d) => <option key={d.id_disciplina} value={d.id_disciplina}>{d.nombre}</option>)}
              </select>
              {estadoCatalogo.error && <span role="alert">{estadoCatalogo.error}</span>}
            </label>

            <label className="offer-field">
              <span>Escenario</span>
              <select value={form.id_escenario} onChange={cambiar('id_escenario')} disabled={!esAdmin && !escenariosFormulario.length} required>
                <option value="">Selecciona un escenario</option>
                 {escenariosFormulario.map(s => (
                  <option key={s.id_escenario} value={s.id_escenario} disabled={s.disponible === false}>
                    {s.nombre}{s.disponible === false ? ' · No disponible' : ''}
                  </option>
                ))}
              </select>
            </label>

            {!esAdmin && consultaEscenarios && (
              <p className="text-sm self-end" role={sugerenciaActual?.error ? 'alert' : 'status'}>
                {sugerenciaActual?.error || (!sugerenciaActual
                  ? 'Consultando escenarios…'
                  : sugerenciaActual.entrenador_ocupado
                    ? 'Ya tienes un entrenamiento en ese horario. Elige otra hora.'
                    : !escenariosFormulario.length
                      ? 'Esta disciplina no tiene escenarios vinculados.'
                      : sugerenciaActual.horario_verificado
                        ? escenarioVerificado
                          ? 'Escenario seleccionado según disponibilidad.'
                          : 'Todos los escenarios vinculados están ocupados. Elige otra hora.'
                        : 'Completa el horario y la vigencia para comprobar la disponibilidad.')}
              </p>
            )}

            {esAdmin && (
              <label className="offer-field">
                <span>Entrenador</span>
                <select value={form.id_entrenador} onChange={cambiar('id_entrenador')} required>
                  <option value="">Selecciona un entrenador</option>
                  {entrenadores.map((t) => <option key={t.id_persona} value={t.id_persona}>{t.nombre_completo}</option>)}
                </select>
              </label>
            )}

            <label className="offer-field">
              <span>Día de la semana</span>
              <select value={form.dia_semana} onChange={cambiar('dia_semana')}>
                {DIAS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>

            <label className="offer-field">
              <span>Hora de inicio</span>
              <input type="time" value={form.hora_inicio} onChange={cambiar('hora_inicio')} required />
            </label>

            <label className="offer-field">
              <span>Hora de fin</span>
              <input type="time" value={form.hora_fin} onChange={cambiar('hora_fin')} required />
            </label>

            <label className="offer-field">
              <span>Vigente desde</span>
              <input type="date" value={form.vigencia_desde} onChange={cambiar('vigencia_desde')} required />
            </label>

            <label className="offer-field">
              <span>Vigente hasta (opcional)</span>
              <input type="date" value={form.vigencia_hasta} onChange={cambiar('vigencia_hasta')} />
            </label>
          </div>

          {mensaje && (
            <p className={`offer-notice ${mensaje.tipo}`} role={mensaje.tipo === 'error' ? 'alert' : 'status'}>
              {mensaje.texto}
            </p>
          )}

          <div className="offer-filter-actions">
            <button className="offer-button offer-button-primary" disabled={guardando || !escenarioVerificado}>
              {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Registrar horario'}
            </button>
            {editandoId && (
              <button type="button" onClick={cancelar} className="offer-button offer-button-secondary" disabled={guardando}>Cancelar</button>
            )}
          </div>
        </form>




        <div className="offer-results-heading">
          <div>
            <h2>Horarios registrados</h2>
            <p>{esAdmin ? 'Consulta y administra los cronogramas existentes.' : 'Consulta los horarios asociados a tu agenda.'}</p>
          </div>
        </div>
        {cargandoFilas && <div className="offer-state" role="status">Cargando cronogramas…</div>}
        <TablaAgenda
          filas={filas}
          vacio={cargandoFilas ? 'Cargando cronogramas…' : 'No hay cronogramas registrados.'}
          acciones={(f) => (
            <>
              <button type="button" onClick={() => editar(f)} className="offer-table-action">Editar</button>
              <button type="button" onClick={() => setBajaPendiente(f)} disabled={bajandoId !== null} className="offer-table-action danger">
                {bajandoId === f.id_cronograma ? 'Procesando…' : 'Dar de baja'}
              </button>
            </>
          )}
        />
      </div>
      {bajaPendiente && (
        <ConfirmarBaja
          titulo="Dar de baja cronograma"
          mensaje={`¿Dar de baja ${bajaPendiente.disciplina} (${bajaPendiente.dia_semana} ${bajaPendiente.hora_inicio.slice(0, 5)})?`}
          onCancelar={() => setBajaPendiente(null)}
          onConfirmar={() => { setBajaPendiente(null); void baja(bajaPendiente) }}
        />
      )}
    </main>
  )
}