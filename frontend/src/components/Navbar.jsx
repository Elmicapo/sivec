import { useEffect, useState } from 'react'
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
  const [menu, setMenu] = useState(null)
  const abierto = menu === location.key
  const accesos = usuario?.rol === 'CMJ'
    ? [...ACCESOS_PUBLICOS, ['/historico-reportes', 'Consultar reportes ciudadanos']]
    : ACCESOS_PUBLICOS

  useEffect(() => {
    const id = location.hash.slice(1)
    if (!id) return
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [location.pathname, location.hash])

  const salir = () => {
    logout()
    navigate('/', { replace: true })
  }

  return (
    <header className="site-header">
      <nav aria-label="Navegación principal" className="site-nav">
        <div className="site-nav-inner sivec-nav-compact">
          <Link aria-label="SIVEC, página de inicio" className="site-brand" to="/">
            <span className="site-brand-symbol"><img src="/branding/SIVEC_isotipo.svg" alt="" /></span>
            <span className="site-brand-copy">
              <strong>SIVEC</strong>
              <small>Sistema de Información, Veeduría y Espacios para el Deporte y la Cultura</small>
            </span>
          </Link>
          <div className="sivec-nav-actions">
            <NavLink end className="site-nav-link" to="/">Inicio</NavLink>
            <button type="button" className="site-nav-link sivec-nav-overflow" aria-controls="sivec-nav-modulos"
              aria-expanded={abierto} onClick={() => setMenu(abierto ? null : location.key)}>Menú</button>
            <div id="sivec-nav-modulos" className={`sivec-nav-modulos${abierto ? ' is-open' : ''}`}>
              {accesos.map(([ruta, nombre]) => <Link key={ruta} to={ruta} className="site-nav-link"
                onClick={() => setMenu(null)}
                aria-current={ruta === location.pathname + location.hash ? 'page' : undefined}>{nombre}</Link>)}
            </div>
            {usuario ? <>
              <NavLink className="site-nav-link" to="/mi-panel">Mi panel</NavLink>
              <details className="sivec-profile" key={location.key} onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.currentTarget.open = false
                  event.currentTarget.querySelector('summary')?.focus()
                }
              }}>
                <summary className="site-nav-login" aria-label="Menú de perfil">
                  <span className="sivec-profile-name">{usuario.nombre || 'Cuenta activa'}</span>
                  <span className="sivec-profile-label">Perfil</span>
                </summary>
                <div className="sivec-profile-menu">
                  <strong>{usuario.nombre || 'Cuenta activa'}</strong>
                  <small>{usuario.rol}</small>
                  <button className="sivec-button sivec-button-secondary" type="button" onClick={salir}>Cerrar sesión</button>
                </div>
              </details>
            </> : <>
              <Link className="site-nav-register sivec-nav-register" state={{ backgroundLocation: location }} to="/registro">Crear cuenta</Link>
              <Link className="site-nav-login" state={{ backgroundLocation: location }} to="/login">Iniciar sesión</Link>
            </>}
          </div>
        </div>
      </nav>
    </header>
  )
}
