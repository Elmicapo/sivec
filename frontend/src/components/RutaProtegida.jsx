import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function RutaProtegida({ roles, children, volverAlPanel = true }) {
  const { usuario } = useAuth()
  const location = useLocation()
  if (!usuario) return <Navigate state={{ from: location }} to="/login" replace />
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />
  if (!volverAlPanel) return children
  const regreso = usuario.rol === 'CMJ' && location.pathname.replace(/\/$/, '') === '/historico-reportes'
    ? 'Volver al panel del CMJ' : 'Volver a Mi panel'
  return <>
    <div className="offer-container sivec-module-back">
      <Link className="sivec-button sivec-button-secondary" to="/mi-panel">← {regreso}</Link>
    </div>
    {children}
  </>
}