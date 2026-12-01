import { startTransition, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const ACCESOS_PUBLICOS = [
  ['/escenarios', 'Escenarios'],
  ['/agenda', 'Cronograma'],
  ['/disciplinas', 'Disciplinas'],
  ['/reportar', 'Reporte ciudadano'],
  ['/seguimiento', 'Seguimiento'],
  ['/#home-offer-title', 'Oferta municipal']
]

export default function Navbar() {
  const { usuario, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const menu = useRef(null)
  const perfil = useRef(null)
  const [abierto, setAbierto] = useState(false)
  const accesos = usuario?.rol === 'CMJ'
    ? [...ACCESOS_PUBLICOS, ['/historico-reportes', 'Consultar reportes ciudadanos']]
    : ACCESOS_PUBLICOS
  const nombre = usuario?.nombre?.trim() || 'Cuenta activa'
  const iniciales = nombre.split(/\s+/).slice(0, 2).map(palabra => Array.from(palabra)[0]).join('').toLocaleUpperCase('es')

  useEffect(() => {
    menu.current?.close()
  }, [location.key])

  useEffect(() => {
    const cerrarFuera = event => {
      if (perfil.current?.open && !perfil.current.contains(event.target)) perfil.current.open = false
    }
    document.addEventListener('pointerdown', cerrarFuera)
    return () => document.removeEventListener('pointerdown', cerrarFuera)
  }, [])

  useEffect(() => {
    const id = location.hash.slice(1)
    if (!id) return
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [location.pathname, location.hash])

  const salir = () => {
    startTransition(() => {
      navigate('/', { replace: true })
      logout()
    })
  }

  return (
    <header className="site-header">
      <nav aria-label="Navegación principal" className="site-nav">
        <div className="site-nav-inner sivec-nav-bar">
          <button type="button" className="sivec-menu-trigger" aria-label="Abrir menú" aria-haspopup="dialog"
            aria-controls="sivec-nav-modulos" aria-expanded={abierto} onClick={() => {
              if (perfil.current) perfil.current.open = false
              menu.current.showModal()
              setAbierto(true)
            }}>
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
          <Link aria-label="SIVEC, página de inicio" className="site-brand" to="/">
            <span className="site-brand-symbol"><img src="/branding/SIVEC_isotipo.svg" alt="" /></span>
            <span className="site-brand-copy"><strong>SIVEC</strong></span>
          </Link>
          <NavLink end className="site-nav-link sivec-nav-home" to="/">Inicio</NavLink>
          <div className="sivec-nav-account">
            {usuario ? (
              <details ref={perfil} className="sivec-profile" key={location.key} onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.currentTarget.open = false
                  event.currentTarget.querySelector('summary')?.focus()
                }
              }}>
                <summary className="sivec-avatar" aria-label="Menú de perfil" title={nombre}>
                  <span aria-hidden="true">{iniciales}</span>
                </summary>
                <div className="sivec-profile-menu">
                  <strong>{nombre}</strong>
                  <small>{usuario.rol}</small>
                  <Link className="sivec-button sivec-button-secondary" to="/mi-panel"
                    onClick={() => { perfil.current.open = false }}>Mi panel</Link>
                  <button className="sivec-button sivec-button-secondary" type="button" onClick={salir}>Cerrar sesión</button>
                </div>
              </details>
            ) : <Link className="site-nav-login" state={{ backgroundLocation: location }} to="/login">Iniciar sesión</Link>}
          </div>
        </div>
      </nav>

      <dialog ref={menu} id="sivec-nav-modulos" className="sivec-nav-drawer" aria-labelledby="sivec-nav-titulo"
        onClose={() => setAbierto(false)}
        onClick={event => { if (event.target === event.currentTarget) menu.current.close() }}>
        <div className="sivec-nav-drawer-body">
          <div className="sivec-nav-drawer-heading">
            <h2 id="sivec-nav-titulo">Navegación</h2>
            <button type="button" className="sivec-button sivec-button-secondary"
              aria-label="Cerrar menú" onClick={() => menu.current.close()} autoFocus>×</button>
          </div>
          <nav aria-label="Módulos de SIVEC" className="sivec-nav-drawer-links">
            {accesos.map(([ruta, nombre]) => (
              <Link key={ruta} to={ruta} onClick={() => menu.current.close()}
                aria-current={ruta === location.pathname + location.hash ? 'page' : undefined}>{nombre}</Link>
            ))}
          </nav>
        </div>
      </dialog>
    </header>
  )
}
