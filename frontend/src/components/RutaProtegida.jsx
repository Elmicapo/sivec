import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function RutaProtegida({ roles, children, volverAlPanel = true }) {
  const { usuario } = useAuth()
  const location = useLocation()
  if (!usuario) return <Navigate state={{ from: location }} to="/login" replace />
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />
  if (!volverAlPanel) return children
  return <>
    <div className="offer-container sivec-module-back">
      <Link className="sivec-button sivec-button-secondary" to="/mi-panel">← Volver a Mi panel</Link>
    </div>
    {children}
  </>
}