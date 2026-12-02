import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getMapaEscenarios } from '../services/veeduriaService'

const MapaEscenarios = lazy(() => import('./MapaEscenarios'))
const RADIO_CERCANIA = 150
const PRECISION_MAXIMA = 75

function distanciaEnMetros(origen, punto) {
  const rad = grados => grados * Math.PI / 180
  const deltaLatitud = rad(punto.latitud - origen.latitude)
  const deltaLongitud = rad(punto.longitud - origen.longitude)
  const a = Math.sin(deltaLatitud / 2) ** 2 +
    Math.cos(rad(origen.latitude)) * Math.cos(rad(punto.latitud)) * Math.sin(deltaLongitud / 2) ** 2
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, a)))
}

export default function MapaReporteCiudadano({ escenarios, seleccionado, elegir, solicitudGps }) {
  const [ubicaciones, setUbicaciones] = useState(null)
  const [errorMapa, setErrorMapa] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [cercanos, setCercanos] = useState([])
  const montado = useRef(false)

  useEffect(() => {
    let activa = true
    montado.current = true
    getMapaEscenarios()
      .then(({ data }) => { if (activa) setUbicaciones(data.data) })
      .catch(() => { if (activa) setErrorMapa(true) })
    return () => { activa = false; montado.current = false }
  }, [])

  const puntos = useMemo(() => {
    const idsValidos = new Set(escenarios.map(escenario => String(escenario.id_escenario)))
    return (ubicaciones || []).filter(punto => {
      if (!idsValidos.has(String(punto.id_escenario)) ||
          !String(punto.latitud ?? '').trim() || !String(punto.longitud ?? '').trim()) return false
      const latitud = Number(punto.latitud)
      const longitud = Number(punto.longitud)
      return Math.abs(latitud) <= 90 && Math.abs(longitud) <= 180 && (latitud !== 0 || longitud !== 0)
    })
  }, [escenarios, ubicaciones])
  const pendientes = useRef(puntos)
  useEffect(() => { pendientes.current = puntos }, [puntos])

  const elegirPunto = useCallback(id => {
    setCercanos([])
    setMensaje('')
    elegir(id)
  }, [elegir])

  function localizar() {
    setCercanos([])
    if (!navigator.geolocation) {
      setMensaje('Este navegador no puede acceder a tu ubicación. Puedes escoger el escenario en la lista.')
      return
    }
    const solicitud = ++solicitudGps.current
    setBuscando(true)
    setMensaje('Buscando escenarios cerca de ti…')
    const finalizar = () => {
      if (!montado.current) return false
      setBuscando(false)
      if (solicitud !== solicitudGps.current) {
        setMensaje('')
        return false
      }
      return true
    }

    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!finalizar()) return
      const opciones = pendientes.current
        .map(punto => ({ punto, distancia: distanciaEnMetros(coords, punto) }))
        .filter(({ distancia }) => distancia <= RADIO_CERCANIA + coords.accuracy)
        .sort((a, b) => a.distancia - b.distancia)
      const [primero, segundo] = opciones
      if (!primero) {
        setMensaje('No encontramos un escenario registrado cerca de tu ubicación. Puedes elegirlo manualmente.')
        return
      }
      const coincidenciaClara = coords.accuracy <= PRECISION_MAXIMA &&
        primero.distancia + coords.accuracy <= RADIO_CERCANIA &&
        (!segundo || segundo.distancia - primero.distancia > 2 * coords.accuracy)
      if (coincidenciaClara) {
        elegir(primero.punto.id_escenario)
        setMensaje('Seleccionamos el escenario más cercano. Confirma el nombre antes de continuar o elige otro.')
        return
      }
      setCercanos(opciones.slice(0, 5))
      setMensaje('La ubicación no distingue con certeza un solo escenario. Elige entre las opciones cercanas o usa la búsqueda.')
    }, error => {
      if (!finalizar()) return
      setMensaje(error.code === 1
        ? 'El permiso de ubicación está desactivado. Puedes elegir un escenario manualmente.'
        : 'No pudimos obtener tu ubicación. Puedes volver a intentarlo o elegir un escenario manualmente.')
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 })
  }

  if (errorMapa) return <p role="status">No se pudo cargar el mapa. Puedes buscar el escenario en la lista.</p>
  if (!ubicaciones) return <p role="status">Cargando mapa de escenarios…</p>
  if (!puntos.length) return <p role="status">Puedes buscar el escenario en la lista. El mapa aún no tiene ubicaciones registradas.</p>

  return (
    <section className="space-y-3" aria-label="Ubicar el escenario">
      <button type="button" className="sivec-button sivec-button-secondary" disabled={buscando} onClick={localizar}>
        {buscando ? 'Buscando ubicación…' : 'Usar mi ubicación'}
      </button>
      {mensaje && <p className="sivec-alert sivec-alert-info" role="status">{mensaje}</p>}
      {cercanos.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Escenarios cercanos">
        {cercanos.map(({ punto, distancia }) => <li key={punto.id_escenario}>
          <button type="button" className="sivec-button sivec-button-secondary" onClick={() => elegirPunto(punto.id_escenario)}>
            {punto.nombre} · {Math.round(distancia)} m aprox.
          </button>
        </li>)}
      </ul>}
      <Suspense fallback={<p role="status">Cargando mapa…</p>}>
        <MapaEscenarios puntos={puntos} seleccionado={ubicaciones.find(punto => String(punto.id_escenario) === seleccionado)?.id_escenario}
          elegir={elegirPunto} />
      </Suspense>
    </section>
  )
}
