import OfertaInstitucional from './pages/OfertaInstitucional';
import MiPanel from './pages/MiPanel';
import AdminEscenarios from './pages/AdminEscenarios';
import { useSyncExternalStore } from 'react';
import { Routes, Route, useLocation, Navigate, Link } from 'react-router-dom';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import RutaProtegida from './components/RutaProtegida';
import Escenarios from './pages/Escenarios';
import InventarioEscenarios from './pages/InventarioEscenarios';
import DetalleEscenario from './pages/DetalleEscenario';
import AgendaPublica from './pages/AgendaPublica';
import Disciplinas from './pages/Disciplinas';
import Reportar from './pages/Reportar';
import PruebaLatencia from './pages/PruebaLatencia';
import AdminDisciplinas from './pages/AdminDisciplinas';
import InformeGeneral from './pages/InformeGeneral';
import SolicitudesEntrenadores from './pages/SolicitudesEntrenadores';
import MiHistorial from './pages/MiHistorial';
import PanelCMJ from './pages/PanelCMJ';
import HistoricoReportes from './pages/HistoricoReportes';
import Entrenadores from './pages/Entrenadores';
import Cronogramas from './pages/Cronogramas';
import PanelEntrenador from './pages/PanelEntrenador';
import MisSolicitudesEntrenador from './pages/MisSolicitudesEntrenador';
import SeguimientoVeeduria from './pages/SeguimientoVeeduria';
import RecuperarContrasena from './pages/RecuperarContrasena';
import ScrollToTop from './components/ScrollToTop';
import AdministrarAgenda from './pages/AdministrarAgenda';

// Componente validador de Roles
const RutaAdministrativa = ({ children }) => {
    const token = localStorage.getItem('token');
    const usuarioString = localStorage.getItem('usuario');
    let esAdmin = false;
    
    if (usuarioString) {
        try {
            const usuario = JSON.parse(usuarioString);
            esAdmin = usuario.rol === 'ADMINISTRATIVO';
        } catch (e) {}
    }

    if (!token || !esAdmin) {
        return <Navigate to="/" />; 
    }
    return children;
};

function suscribirConexion(actualizar) {
  window.addEventListener('online', actualizar);
  window.addEventListener('offline', actualizar);
  return () => {
    window.removeEventListener('online', actualizar);
    window.removeEventListener('offline', actualizar);
  };
}

const leerConexion = () => navigator.onLine;

function App() {
  const location = useLocation();
  const conectado = useSyncExternalStore(suscribirConexion, leerConexion);
  const authMode = location.pathname === '/registro'
    ? 'registro'
    : location.pathname === '/login'
      ? 'login'
      : null;
      
  const backgroundLocation = authMode
    ? location.state?.backgroundLocation || { ...location, pathname: '/', search: '', hash: '' }
    : location;

  return (
    <>
      <ScrollToTop />
      <Navbar />
      {!conectado && (
        <p role="status" className="sivec-alert sivec-alert-info">
          Estás sin conexión. Puedes ver las consultas guardadas, que pueden estar desactualizadas. Conéctate para consultar datos nuevos o enviar información.
        </p>
      )}
      <Routes location={backgroundLocation}>
        {/* Vistas Públicas */}
        <Route path="/" element={<Escenarios />} />
        <Route path="/mi-panel" element={<RutaProtegida volverAlPanel={false}><MiPanel /></RutaProtegida>} />
        <Route path="/oferta" element={<OfertaInstitucional />} />
        <Route path="/agenda" element={<AgendaPublica />} />
        <Route path="/escenarios" element={<InventarioEscenarios />} />
        <Route path="/escenarios/:id" element={<DetalleEscenario />} />
        <Route path="/disciplinas" element={<Disciplinas />} />
        <Route path="/reportar" element={<Reportar />} />
        <Route path="/seguimiento" element={<SeguimientoVeeduria />} />
        <Route path="/recuperar-contrasena" element={<RecuperarContrasena key="recuperar" />} />
        <Route path="/restablecer-contrasena" element={<RecuperarContrasena key="restablecer" restablecer />} />

        {/* --- NUEVA VISTA ADMINISTRATIVA DE CRONOGRAMAS --- */}
        <Route 
            path="/panel-admin" 
            element={
                <RutaAdministrativa>
                    <Navigate to="/cronogramas" replace />
                </RutaAdministrativa>
            } 
        />

        {/* Vistas Protegidas */}
        <Route path="/admin/prueba-latencia" element={<RutaProtegida roles={['ADMINISTRATIVO']}><PruebaLatencia /></RutaProtegida>} />
        <Route path="/admin" element={<RutaProtegida roles={['ADMINISTRATIVO']}><AdminDisciplinas /></RutaProtegida>} />
        <Route path="/admin/escenarios" element={<RutaProtegida roles={['ADMINISTRATIVO']}><AdminEscenarios /></RutaProtegida>} />
        <Route path="/admin/informes" element={<RutaProtegida roles={['ADMINISTRATIVO']}><InformeGeneral /></RutaProtegida>} />
        <Route path="/admin/solicitudes-entrenadores" element={<RutaProtegida roles={['ADMINISTRATIVO']}><SolicitudesEntrenadores /></RutaProtegida>} />
        
        {/* RUTA CORREGIDA: Asignada a ENTRENADOR y ADMINISTRATIVO bajo /entrenador/agenda */}
        <Route 
          path="/entrenador/agenda" 
          element={<RutaProtegida roles={['ENTRENADOR', 'ADMINISTRATIVO']}><AdministrarAgenda /></RutaProtegida>} 
        />

        <Route path="/cronogramas" element={<RutaProtegida roles={['ADMINISTRATIVO', 'ENTRENADOR']}><Cronogramas /></RutaProtegida>} />
        <Route path="/entrenadores" element={<RutaProtegida roles={['ADMINISTRATIVO', 'DEPORTISTA']}><Entrenadores /></RutaProtegida>} />
        <Route path="/entrenador" element={<RutaProtegida roles={['ENTRENADOR']}><PanelEntrenador /></RutaProtegida>} />
        <Route path="/entrenador/solicitudes" element={<RutaProtegida roles={['ENTRENADOR']}><MisSolicitudesEntrenador /></RutaProtegida>} />
        <Route path="/deportista" element={<RutaProtegida roles={['DEPORTISTA']}><MiHistorial /></RutaProtegida>} />
        <Route path="/historico-reportes" element={<RutaProtegida><HistoricoReportes /></RutaProtegida>} />
        <Route path="/cmj" element={<RutaProtegida roles={['CMJ']}><PanelCMJ /></RutaProtegida>} />
        <Route path="*" element={
          <main className="offer-page">
            <section className="offer-container offer-container-narrow offer-filter-panel">
              <header className="offer-page-heading">
                <h1>Página no encontrada</h1>
                <p>Revisa la dirección o vuelve al inicio de SIVEC.</p>
              </header>
              <Link to="/" className="offer-button offer-button-primary">Volver a Inicio</Link>
            </section>
          </main>
        } />
      </Routes>
      
      {authMode && <AuthModal mode={authMode} />}
    </>
  );
}

export default App;