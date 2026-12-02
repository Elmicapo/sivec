import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function RegresoPanel({ alternativa, etiqueta }) {
  const { usuario } = useAuth()
  const texto = usuario?.rol === 'CMJ' ? 'Regresar al panel del CMJ' : 'Regresar a mi panel'
  const destino = usuario ? '/mi-panel' : alternativa
  return destino ? <Link className="sivec-button sivec-button-secondary mb-3" to={destino}>← {usuario ? texto : etiqueta}</Link> : null
}
