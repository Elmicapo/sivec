import { useEffect, useState } from 'react'
import api from '../services/api'

const ruta = '/escenarios/administracion'
const inicial = { nombre: '', ubicacion: '', tipo: '', capacidad_aforo: '' }

export default function AdminEscenarios() {
  const [filas, setFilas] = useState(null)
  const [form, setForm] = useState(inicial)
  const [editando, setEditando] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState(null)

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
      await cargar()
    } catch (error) {
      setAviso({ error: error.response?.data?.message || 'No se pudo guardar el escenario.' })
    } finally {
      setOcupado(false)
    }
  }

  const baja = async escenario => {
    if (!window.confirm(`¿Dar de baja ${escenario.nombre} y sus cronogramas activos?`)) return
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

  return (
    <main className="offer-page">
      <div className="offer-container space-y-6">
        <header className="offer-page-heading"><h1>Administrar escenarios</h1></header>
        <form className="offer-filter-panel space-y-4" onSubmit={guardar}>
          <h2>{editando ? 'Editar escenario' : 'Nuevo escenario'}</h2>
          <fieldset disabled={ocupado} className="offer-filter-grid">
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
            {editando && <button className="offer-button offer-button-secondary" type="button" onClick={() => { setEditando(null); setForm(inicial) }}>Cancelar</button>}
          </div>
        </form>
        {aviso && <p role={aviso.error ? 'alert' : 'status'} className={`offer-notice ${aviso.error ? 'error' : 'ok'}`}>{aviso.error || aviso.texto}</p>}
        <section className="offer-filter-panel space-y-4">
          <h2>Escenarios registrados</h2>
          {!filas && !aviso?.error && <p role="status">Cargando escenarios…</p>}
          {filas?.length === 0 && <p>No hay escenarios registrados.</p>}
          <ul className="divide-y divide-gray-200">
            {filas?.map(escenario => (
              <li key={escenario.id_escenario} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <strong>{escenario.nombre}</strong>
                  <p>{escenario.ubicacion} · {escenario.tipo} · {escenario.activo ? escenario.estado_semaforo : 'Dado de baja'}</p>
                </div>
                <div className="flex flex-wrap gap-4">
                  <button type="button" className="offer-table-action" disabled={ocupado} onClick={() => {
                    setEditando(escenario.id_escenario)
                    setForm({ nombre: escenario.nombre, ubicacion: escenario.ubicacion, tipo: escenario.tipo, capacidad_aforo: escenario.capacidad_aforo ?? '' })
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}>Editar</button>
                  {Boolean(escenario.activo) && <button type="button" className="offer-table-action danger" disabled={ocupado} onClick={() => baja(escenario)}>Dar de baja</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
