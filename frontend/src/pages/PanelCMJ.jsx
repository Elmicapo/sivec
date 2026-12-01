import { useCallback, useEffect, useState } from 'react';
import useActualizarLista from '../hooks/useActualizarLista'
import RevisionCMJ from '../components/RevisionCMJ';
import { getHistorico } from '../services/veeduriaService';

import Semaforo from '../components/Semaforo';
import BotonExportar from '../components/BotonExportar';
import api from '../services/api';

function SeccionCMJ({ titulo, consultar, vacio, rutaExportacion, filtros, children }) {
    const [actualizacion, setActualizacion] = useState(0);
    const [consulta, setConsulta] = useState({ cargando: true });

    useEffect(() => {
        let activa = true;
        consultar()
            .then(({ data }) => {
                if (!Array.isArray(data?.data)) throw new Error('Respuesta de lista inválida.');
                if (activa) setConsulta({ filas: data.data });
            })
            .catch(error => {
                if (activa) setConsulta({ error: error.response?.data?.message || 'No se pudo cargar esta sección.' });
            });
        return () => { activa = false; };
    }, [consultar, actualizacion]);

    useActualizarLista(() => {
        setActualizacion(valor => valor + 1);
    });

    const actualizar = () => {
        setConsulta({ cargando: true });
        setActualizacion(valor => valor + 1);
    };

    return (
        <section className="sivec-card sivec-card-flush overflow-hidden" aria-busy={Boolean(consulta.cargando)}>
            <header className="px-5 py-4 border-b border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-gray-800">{titulo}</h2>
                <div className="flex flex-wrap items-start gap-2">
                <button type="button" onClick={actualizar} disabled={consulta.cargando} className="offer-button offer-button-secondary" aria-label={`Actualizar: ${titulo}`}>
                    Actualizar
                </button>
                {rutaExportacion && <BotonExportar key={JSON.stringify(filtros)} ruta={rutaExportacion} filtros={filtros}
                    disabled={!consulta.filas?.length || consulta.cargando} />}
                </div>
            </header>
            {consulta.cargando && <p className="offer-state m-4 text-sm" role="status">Cargando…</p>}
            {consulta.error && <p className="sivec-alert sivec-alert-error m-5" role="alert">{consulta.error}</p>}
            {consulta.filas && (consulta.filas.length ? children(consulta.filas) : (
                <p className="offer-state m-4 text-sm">{vacio}</p>
            ))}
        </section>
    );
}

function ListaReportes({ reportes, oficializacion = false, abrir }) {
    return (
        <ul className="divide-y divide-gray-100">
            {reportes.map(reporte => (
                <li key={reporte.id_reporte} className="p-5 space-y-2 text-sm text-gray-700">
                    <h3 className="font-semibold text-gray-900">{reporte.escenario}</h3>
                    <p>Reporte #{reporte.id_reporte} · {reporte.fecha_reporte}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                        {oficializacion && <span className="flex flex-wrap items-center gap-2">Estado actual: <Semaforo estado={reporte.estado_actual} /></span>}
                        <span className="flex flex-wrap items-center gap-2">Estado propuesto: <span className="sivec-status sivec-status-neutral">{reporte.estado_propuesto}</span></span>
                    </div>
                    {reporte.descripcion && <p className="whitespace-pre-wrap wrap-break-word">{reporte.descripcion}</p>}
                    <button type="button" className="offer-button offer-button-secondary mt-2" onClick={() => abrir(reporte)}>
                        {oficializacion ? 'Revisar oficialización' : 'Revisar reporte'}
                    </button>
                </li>
            ))}
        </ul>
    );
}

export default function PanelCMJ() {
    const [revision, setRevision] = useState(null);
    const [actualizacion, setActualizacion] = useState(0);
    const [mensaje, setMensaje] = useState('');
    const [bandeja, setBandeja] = useState('pendientes');
    const [busqueda, setBusqueda] = useState('');
    const [q, setQ] = useState('');
    const rutas = {
        pendientes: '/escenarios/reportes/pendientes',
        oficializacion: '/escenarios/reportes/validados-pendientes-oficializacion',
        propuestas: '/escenarios/solicitudes/pendientes',
        historico: '/reportes/historico-veedurias'
    };
    const ruta = rutas[bandeja];
    const consultar = useCallback(() => api.get(ruta, { params: { q } }), [ruta, q]);
    const opciones = [
        ['pendientes', 'Reportes pendientes'],
        ['oficializacion', 'Por oficializar'],
        ['propuestas', 'Propuestas de escenarios'],
        ['historico', 'Histórico']
    ];

    const finalizar = texto => {
        setRevision(null);
        setMensaje(texto);
        setActualizacion(valor => valor + 1);
    };

    return (
        <div className="offer-page min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto space-y-8">
                <header className="offer-page-heading">
                    <h1>Veeduría de escenarios (CMJ)</h1>
                    <p>La validación y la oficialización del semáforo son operaciones independientes.</p>
                </header>

                {mensaje && <p className="sivec-alert sivec-alert-success" role="status">{mensaje}</p>}

                <nav className="sivec-module-nav" aria-label="Bandejas de veeduría">
                    {opciones.map(([id, titulo]) => <button key={id} type="button" aria-pressed={bandeja === id}
                        className={`sivec-button sivec-button-${bandeja === id ? 'primary' : 'secondary'}`}
                        onClick={() => setBandeja(id)}>{titulo}</button>)}
                </nav>
                <form className="sivec-card sivec-filter-bar" onSubmit={event => { event.preventDefault(); setQ(busqueda.trim()) }}>
                    <label className="offer-field">Buscar en la bandeja
                        <input className="sivec-input" type="search" value={busqueda} maxLength={120}
                            onChange={event => setBusqueda(event.target.value)} placeholder="Escenario, referencia o estado" />
                    </label>
                    <button className="sivec-button sivec-button-primary">Buscar</button>
                    {q && <button type="button" className="sivec-button sivec-button-secondary" onClick={() => { setBusqueda(''); setQ('') }}>Limpiar</button>}
                </form>
                {q && <p className="text-sm" role="status">Filtro aplicado: «{q}»</p>}
                <div key={`${bandeja}:${q}:${actualizacion}`}>
                    {bandeja === 'pendientes' && <SeccionCMJ titulo="Reportes pendientes" consultar={consultar} rutaExportacion={ruta + '/exportar'} filtros={{ q }} vacio="No se encontraron reportes pendientes.">
                        {filas => <ListaReportes reportes={filas} abrir={item => setRevision({ tipo: 'reporte', item })} />}
                    </SeccionCMJ>}
                    {bandeja === 'oficializacion' && <SeccionCMJ titulo="Pendientes de oficialización" consultar={consultar} rutaExportacion={ruta + '/exportar'} filtros={{ q }} vacio="No se encontraron reportes por oficializar.">
                        {filas => <ListaReportes reportes={filas} oficializacion abrir={item => setRevision({ tipo: 'oficializacion', item })} />}
                    </SeccionCMJ>}
                    {bandeja === 'propuestas' && <SeccionCMJ titulo="Propuestas de escenarios" consultar={consultar} rutaExportacion={ruta + '/exportar'} filtros={{ q }} vacio="No se encontraron propuestas pendientes.">
                        {filas => (
                            <ul className="divide-y divide-gray-100">
                                {filas.map(propuesta => (
                                    <li key={propuesta.id_solicitud_escenario} className="p-5 space-y-2 text-sm text-gray-700">
                                        <h3 className="font-semibold text-gray-900">{propuesta.nombre_escenario}</h3>
                                        <p>{[propuesta.disciplina, propuesta.tipo_escenario].filter(Boolean).join(' · ')}</p>
                                        <p>{[propuesta.comuna, propuesta.barrio, propuesta.corregimiento, propuesta.localidad_rural].filter(Boolean).join(' · ')}</p>
                                        <p>Propuesta #{propuesta.id_solicitud_escenario} · {propuesta.fecha_solicitud}</p>
                                        <button type="button" className="offer-button offer-button-secondary mt-2" onClick={() => setRevision({ tipo: 'propuesta', item: propuesta })}>
                                            Revisar propuesta
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </SeccionCMJ>}
                    {bandeja === 'historico' && <HistoricoVeedurias consultar={consultar} rutaExportacion={ruta + '/exportar'} filtros={{ q }} />}
                </div>
                {revision && <RevisionCMJ {...revision} cerrar={() => setRevision(null)} finalizar={finalizar} />}
            </div>
        </div>
    );
}

export function HistoricoVeedurias({ consultar = getHistorico, rutaExportacion, filtros } = {}) {
    return (
        <SeccionCMJ titulo="Histórico de veedurías" consultar={consultar} rutaExportacion={rutaExportacion} filtros={filtros} vacio="Todavía no hay reportes en el histórico.">
            {filas => (
                <div className="sivec-table-container sivec-table-container-flush" role="region" aria-label="Tabla del histórico de veedurías" tabIndex={0}>
                    <table className="sivec-table">
                        <thead className="bg-gray-50 border-b border-gray-200 text-xs text-gray-500 uppercase tracking-wider">
                            <tr>
                                {['Escenario', 'Reportante', 'Estado propuesto', 'Estado', 'Validó', 'Fecha del reporte', 'Observación'].map(columna => (
                                    <th key={columna} scope="col" className="px-5 py-3 font-medium whitespace-nowrap">{columna}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="text-sm divide-y divide-gray-100">
                            {filas.map(reporte => (
                                <tr key={reporte.id_reporte} className="hover:bg-gray-50">
                                    <td className="px-5 py-4 font-semibold">{reporte.escenario}</td>
                                    <td className="px-5 py-4">{reporte.reportante || '—'}</td>
                                    <td className="px-5 py-4">{reporte.estado_propuesto}</td>
                                    <td className="px-5 py-4">{reporte.estado_reporte}</td>
                                    <td className="px-5 py-4">{reporte.validado_por || '—'}</td>
                                    <td className="px-5 py-4 whitespace-nowrap">{reporte.fecha_reporte}</td>
                                    <td className="px-5 py-4">{reporte.observacion_cmj || '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </SeccionCMJ>
    );
}
