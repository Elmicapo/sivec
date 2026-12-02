import { useState } from 'react'
import api from '../services/api'

export default function BotonExportar({ ruta, filtros, disabled, formato = 'xlsx' }) {
  const [exportando, setExportando] = useState(false)
  const [error, setError] = useState('')
  async function exportar() {
    setError('')
    setExportando(true)
    try {
      const respuesta = await api.get(ruta, { params: { ...filtros, formato }, responseType: 'blob' })
      const archivo = URL.createObjectURL(respuesta.data)
      const enlace = document.createElement('a')
      enlace.href = archivo
      enlace.download = respuesta.headers['content-disposition']?.match(/filename="([^"]+)"/)?.[1] || `sivec.${formato}`
      enlace.click()
      window.setTimeout(() => URL.revokeObjectURL(archivo), 1000)
    } catch (fallo) {
      let mensaje = 'No se pudo descargar el archivo.'
      if (fallo.response?.data instanceof Blob) {
        try { mensaje = JSON.parse(await fallo.response.data.text()).message || mensaje } catch { /* Fallo sin mensaje JSON. */ }
      }
      setError(mensaje)
    } finally {
      setExportando(false)
    }
  }

  return (
    <div>
      <button type="button" className="sivec-button sivec-button-secondary" onClick={exportar} disabled={disabled || exportando}>
        {exportando ? 'Exportando…' : `Exportar ${(formato === 'xlsx' ? 'Excel' : 'PDF')}`}
      </button>
      {error && <p role="alert" className="sivec-alert sivec-alert-error mt-2">{error}</p>}
    </div>
  )
}
