import { useEffect, useId, useRef } from 'react'

export default function ConfirmarBaja({ titulo, mensaje, onCancelar, onConfirmar }) {
  const ref = useRef(null)
  const tituloId = useId()
  const mensajeId = useId()

  useEffect(() => {
    const dialogo = ref.current
    const accionAnterior = document.activeElement
    dialogo.showModal()
    return () => {
      if (dialogo.open) dialogo.close()
      if (accionAnterior instanceof HTMLElement && accionAnterior.isConnected) {
        accionAnterior.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="sivec-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border p-5 shadow-xl backdrop:bg-black/50 sm:p-6"
      aria-labelledby={tituloId}
      aria-describedby={mensajeId}
      onCancel={event => { event.preventDefault(); onCancelar() }}
    >
      <h2 id={tituloId} className="text-xl font-bold">{titulo}</h2>
      <p id={mensajeId} className="mt-3 wrap-anywhere">{mensaje}</p>
      <div className="sivec-dialog-actions mt-6">
        <button type="button" className="sivec-button sivec-button-secondary" onClick={onCancelar} autoFocus>
          Cancelar
        </button>
        <button type="button" className="sivec-button sivec-button-danger" onClick={onConfirmar}>
          Dar de baja
        </button>
      </div>
    </dialog>
  )
}
