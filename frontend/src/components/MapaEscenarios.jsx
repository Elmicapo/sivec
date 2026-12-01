import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const CENTRO_APARTADO = [7.883, -76.636]
const ESTADOS = {
  VERDE: { clase: 'verde', nombre: 'Buen estado' },
  AMARILLO: { clase: 'amarillo', nombre: 'En mantenimiento' },
  ROJO: { clase: 'rojo', nombre: 'Deteriorado' }
}
const SIN_ESTADO = { clase: 'neutro', nombre: 'Estado no disponible' }

export default function MapaEscenarios({ puntos, seleccionado, elegir, mostrarCalles = true }) {
  const nodo = useRef(null)
  const mapa = useRef(null)
  const capa = useRef(null)
  const marcadores = useRef(new Map())
  const [baseNoDisponible, setBaseNoDisponible] = useState(false)

  useEffect(() => {
    const instancia = L.map(nodo.current, { scrollWheelZoom: false }).setView(CENTRO_APARTADO, 12)
    mapa.current = instancia
    capa.current = L.layerGroup().addTo(instancia)
    return () => instancia.remove()
  }, [])

  useEffect(() => {
    if (!mostrarCalles) return
    const base = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxNativeZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(mapa.current)
    let teselasCargadas = 0
    base.on('loading', () => { teselasCargadas = 0 })
    base.on('tileload', () => { teselasCargadas += 1 })
    base.on('load', () => setBaseNoDisponible(teselasCargadas === 0))
    return () => base.remove()
  }, [mostrarCalles])

  useEffect(() => {
    capa.current.clearLayers()
    marcadores.current.clear()
    for (const punto of puntos) {
      const estado = ESTADOS[punto.estado_semaforo] || SIN_ESTADO
      const marcador = L.marker([punto.latitud, punto.longitud], {
        title: `${punto.nombre} · ${estado.nombre}`,
        icon: L.divIcon({ className: `sivec-map-pin sivec-map-pin-${estado.clase}`, iconSize: [22, 22] })
      }).addTo(capa.current)
      const icono = marcador.getElement()
      icono.setAttribute('aria-label', `${punto.nombre} · ${estado.nombre}`)
      icono.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        event.stopPropagation()
        elegir(punto.id_escenario)
      })
      marcador.on('click', () => elegir(punto.id_escenario))
      marcadores.current.set(punto.id_escenario, marcador)
    }
    if (puntos.length) {
      mapa.current.fitBounds(puntos.map(punto => [punto.latitud, punto.longitud]), { maxZoom: 15, padding: [28, 28] })
    } else {
      mapa.current.setView(CENTRO_APARTADO, 12)
    }
  }, [puntos, elegir])

  useEffect(() => {
    for (const [id, marcador] of marcadores.current) {
      const activo = id === seleccionado
      marcador.getElement()?.classList.toggle('sivec-map-pin-selected', activo)
      marcador.setZIndexOffset(activo ? 1000 : 0)
      if (activo) mapa.current.panTo(marcador.getLatLng(), { animate: false })
    }
  }, [seleccionado, puntos])

  return (
    <div>
      <div ref={nodo} className={mostrarCalles ? 'sivec-map-canvas' : 'sivec-map-canvas sivec-map-grid'} aria-label="Mapa interactivo de escenarios de Apartadó" role="region" />
      {mostrarCalles && baseNoDisponible && <p className="sivec-alert sivec-alert-info mt-3" role="status">
        El mapa base no está disponible. Puedes consultar los escenarios en la lista.
      </p>}
    </div>
  )
}
