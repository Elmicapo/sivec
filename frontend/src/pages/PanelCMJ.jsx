import { useEffect, useState } from 'react';
import useActualizarLista from '../hooks/useActualizarLista'
import RevisionCMJ from '../components/RevisionCMJ';
import {
    getHistorico,
    getPendientes,
    getPendientesOficializacion,
    getSolicitudesEscenarioPendientes
} from '../services/veeduriaService';

import Semaforo from '../components/Semaforo';

function SeccionCMJ({ titulo, consultar, vacio, children }) {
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
                <button type="button" onClick={actualizar} disabled={consulta.cargando} className="offer-button offer-button-secondary" aria-label={`Actualizar: ${titulo}`}>
                    Actualizar
                </button>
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

                <div key={actualizacion} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    <SeccionCMJ titulo="Reportes pendientes" consultar={getPendientes} vacio="No hay reportes pendientes.">
                        {filas => <ListaReportes reportes={filas} abrir={item => setRevision({ tipo: 'reporte', item })} />}
                    </SeccionCMJ>
                    <SeccionCMJ titulo="Pendientes de oficialización" consultar={getPendientesOficializacion} vacio="No hay reportes validados pendientes de oficialización.">
                        {filas => <ListaReportes reportes={filas} oficializacion abrir={item => setRevision({ tipo: 'oficializacion', item })} />}
                    </SeccionCMJ>
                    <SeccionCMJ titulo="Propuestas de escenarios" consultar={getSolicitudesEscenarioPendientes} vacio="No hay propuestas pendientes.">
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
                    </SeccionCMJ>
                </div>

                <HistoricoVeedurias key={`historico-${actualizacion}`} />
                {revision && <RevisionCMJ {...revision} cerrar={() => setRevision(null)} finalizar={finalizar} />}
            </div>
        </div>
    );
}

export function HistoricoVeedurias() {
    return (
        <SeccionCMJ titulo="Histórico de veedurías" consultar={getHistorico} vacio="Todavía no hay reportes en el histórico.">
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
