import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmarBaja from '../components/ConfirmarBaja'
import api from '../services/api'
import Semaforo from '../components/Semaforo'

const ruta = '/escenarios/administracion'
const inicial = { nombre: '', ubicacion: '', tipo: '', capacidad_aforo: '' }

export default function AdminEscenarios() {
  const [filas, setFilas] = useState(null)
  const [form, setForm] = useState(inicial)
  const [editando, setEditando] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [bajaPendiente, setBajaPendiente] = useState(null)

  const cargar = async () => {
    try {
      const { data } = await api.get(ruta)
      setFilas(data.data)
    } catch {
      setAviso({ error: 'No se pudo cargar el inventario de escenarios.' })
    }
  }

  useEffect(() => {
    let activa = true
    api.get(ruta)
      .then(({ data }) => { if (activa) setFilas(data.data) })
      .catch(() => { if (activa) setAviso({ error: 'No se pudo cargar el inventario de escenarios.' }) })
    return () => { activa = false }
  }, [])

  const guardar = async event => {
    event.preventDefault()
    setOcupado(true)
    setAviso(null)
    try {
      const datos = { ...form, capacidad_aforo: form.capacidad_aforo === '' ? null : Number(form.capacidad_aforo) }
      const { data } = editando ? await api.put(`${ruta}/${editando}`, datos) : await api.post(ruta, datos)
      setEditando(null)
      setForm(inicial)
      setAviso({ texto: data.message })
      setMostrarFormulario(false)
      await cargar()
    } catch (error) {
      setAviso({ error: error.response?.data?.message || 'No se pudo guardar el escenario.' })
    } finally {
      setOcupado(false)
    }
  }

  const baja = async escenario => {
    setOcupado(true)
    setAviso(null)
    try {
      const { data } = await api.delete(`${ruta}/${escenario.id_escenario}`)
      setFilas(actuales => actuales.map(fila =>
        fila.id_escenario === escenario.id_escenario ? { ...fila, activo: 0 } : fila
      ))
      setAviso({ texto: data.message })
    } catch (error) {
      setAviso({ error: error.response?.data?.message || 'No se pudo dar de baja el escenario.' })
    } finally {
      setOcupado(false)
    }
  }

  const normalizar = valor => String(valor ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const texto = normalizar(busqueda.trim())
  const resultados = filas?.filter(fila =>
    [fila.nombre, fila.ubicacion, fila.tipo].some(valor => normalizar(valor).includes(texto)) &&
    (!estado || (fila.activo ? fila.estado_semaforo === estado : estado === 'BAJA'))
  )

  const acciones = escenario => (
    <details className="sivec-row-actions">
      <summary className="sivec-button sivec-button-secondary" aria-label={`Acciones para ${escenario.nombre}`}>Acciones</summary>
      <div className="flex flex-wrap gap-3 p-2">
        <button type="button" className="offer-table-action" disabled={ocupado} onClick={() => {
          setEditando(escenario.id_escenario)
          setForm({ nombre: escenario.nombre, ubicacion: escenario.ubicacion, tipo: escenario.tipo, capacidad_aforo: escenario.capacidad_aforo ?? '' })
          setMostrarFormulario(true)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}>Editar</button>
        {Boolean(escenario.activo) && <button type="button" className="offer-table-action danger" disabled={ocupado}
          onClick={() => setBajaPendiente(escenario)}>Dar de baja</button>}
      </div>
    </details>
  )

  const indicador = escenario => escenario.activo
    ? <Semaforo estado={escenario.estado_semaforo} />
    : <span className="sivec-status sivec-status-neutral">Dado de baja</span>

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading">
          <h1>Escenarios</h1>
          <p>Consulta el inventario y gestiona los escenarios de la oferta.</p>
          <nav className="sivec-module-nav" aria-label="Administrar oferta">
            <Link className="sivec-button sivec-button-secondary" to="/admin">Disciplinas</Link>
            <Link className="sivec-button sivec-button-primary" aria-current="page" to="/admin/escenarios">Escenarios</Link>
          </nav>
        </header>
        <section className="sivec-card sivec-filter-bar" aria-label="Filtros de escenarios">
          <label className="offer-field">Buscar escenario
            <input type="search" className="sivec-input" value={busqueda} onChange={event => setBusqueda(event.target.value)}
              placeholder="Nombre, tipo o ubicación" />
          </label>
          <label className="offer-field">Estado
            <select className="sivec-input" value={estado} onChange={event => setEstado(event.target.value)}>
              <option value="">Todos los estados</option>
              <option value="VERDE">Buen estado</option><option value="AMARILLO">En mantenimiento</option>
              <option value="ROJO">Deteriorado</option><option value="BAJA">Dados de baja</option>
            </select>
          </label>
          {(busqueda || estado) && <button type="button" className="sivec-button sivec-button-secondary"
            onClick={() => { setBusqueda(''); setEstado('') }}>Limpiar</button>}
          <button type="button" className="sivec-button sivec-button-primary" onClick={() => {
            setEditando(null); setForm(inicial); setMostrarFormulario(true)
          }}>Nuevo escenario</button>
        </section>
        {mostrarFormulario && <form className="sivec-card space-y-4" onSubmit={guardar}>
          <h2>{editando ? 'Editar escenario' : 'Nuevo escenario'}</h2>
          <fieldset disabled={ocupado} className="offer-filter-grid offer-filter-grid-two">
            {[['nombre', 'Nombre', 120], ['ubicacion', 'Ubicación', 200], ['tipo', 'Tipo', 60]].map(([campo, etiqueta, max]) => (
              <label className="offer-field" key={campo}>{etiqueta}
                <input value={form[campo]} maxLength={max} required
                  onChange={event => setForm({ ...form, [campo]: event.target.value })} />
              </label>
            ))}
            <label className="offer-field">Aforo (opcional)
              <input type="number" min="1" max="2147483647" value={form.capacidad_aforo}
                onChange={event => setForm({ ...form, capacidad_aforo: event.target.value })} />
            </label>
          </fieldset>
          <div className="offer-filter-actions">
            <button className="offer-button offer-button-primary" disabled={ocupado}>{editando ? 'Guardar cambios' : 'Crear escenario'}</button>
            <button className="offer-button offer-button-secondary" type="button" onClick={() => { setEditando(null); setForm(inicial); setMostrarFormulario(false) }}>Cancelar</button>
          </div>
        </form>}
        {aviso && <p role={aviso.error ? 'alert' : 'status'} className={`offer-notice ${aviso.error ? 'error' : 'ok'}`}>{aviso.error || aviso.texto}</p>}
        <section className="sivec-card space-y-4">
          <h2 className="text-lg font-bold text-[var(--color-primary)]">Escenarios registrados</h2>
          {!filas && !aviso?.error && <p className="offer-state" role="status">Cargando escenarios…</p>}
          {aviso?.error && !filas && <button type="button" className="sivec-button sivec-button-secondary" onClick={() => { setAviso(null); void cargar() }}>Reintentar</button>}
          {resultados && <p className="text-sm" role="status">{resultados.length} escenarios</p>}
          {resultados?.length === 0 && <p className="offer-state">No hay escenarios para estos filtros.</p>}
          {resultados?.length > 0 && <>
            <div className="sivec-table-container hidden md:block" role="region" aria-label="Inventario de escenarios" tabIndex={0}>
              <table className="sivec-table">
                <thead><tr>{['Escenario', 'Tipo', 'Ubicación', 'Estado', 'Acciones'].map(titulo => <th scope="col" key={titulo}>{titulo}</th>)}</tr></thead>
                <tbody>{resultados.map(escenario => (
                  <tr key={escenario.id_escenario}>
                    <td className="wrap-anywhere font-semibold">{escenario.nombre}</td><td>{escenario.tipo}</td>
                    <td className="wrap-anywhere">{escenario.ubicacion}</td><td>{indicador(escenario)}</td><td>{acciones(escenario)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <ul className="space-y-3 md:hidden">
              {resultados.map(escenario => <li className="sivec-card space-y-2" key={escenario.id_escenario}>
                <h3 className="font-bold wrap-anywhere">{escenario.nombre}</h3>
                <p className="wrap-anywhere">{escenario.tipo} · {escenario.ubicacion}</p>
                {indicador(escenario)}
                {acciones(escenario)}
              </li>)}
            </ul>
          </>}
        </section>
      </div>
      {bajaPendiente && (
        <ConfirmarBaja
          titulo="Dar de baja escenario"
          mensaje={`¿Dar de baja ${bajaPendiente.nombre} y sus cronogramas activos?`}
          onCancelar={() => setBajaPendiente(null)}
          onConfirmar={() => { setBajaPendiente(null); void baja(bajaPendiente) }}
        />
      )}
    </main>
  )
}
