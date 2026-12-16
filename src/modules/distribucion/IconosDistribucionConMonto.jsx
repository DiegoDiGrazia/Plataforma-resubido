import React, { useState, useEffect, useMemo, useRef } from 'react';
import { editarDistribucionGeneracion } from '@/api/apis';
import { obtenerGastos } from '@/api/presupuestosApi';
import { useSelector } from 'react-redux';
import { Modal, Button } from 'react-bootstrap';
import { mismoId } from '@/shared/utils/clientes';
import { CANALES, presupuestadoPorCanal, cantidadNotasPresupuesto, dividirEnPartes } from '@/shared/utils/presupuestoContrato';
import { esGastoDePlan } from '@/shared/utils/gastosPlan';

const obtenerColorDeEstadoDistribucionDeNota = (valor) => {
    if (valor == null) return 'text-danger';
    if (valor === '1111-11-11') return 'text-warning';
    return 'text-success';
};

const obtenerFechaDeHoy = () => {
    const hoy = new Date();
    const año = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return `${año}-${mes}-${dia}`;
};

export const PLATAFORMAS = [
    { key: 'meta', campoPrimerDato: 'primer_dato_en_meta', campoMonto: 'monto_meta', icono: 'bi-meta', label: 'Meta' },
    { key: 'dv360', campoPrimerDato: 'primer_dato_en_360', campoMonto: 'monto_dv360', icono: 'bi-google', label: 'DV360' },
    { key: 'x', campoPrimerDato: 'primer_dato_en_x', campoMonto: 'monto_x', icono: 'bi-twitter', label: 'X' },
    { key: 'youtube', campoPrimerDato: 'primer_dato_en_youtube', campoMonto: 'monto_youtube', icono: 'bi-youtube', label: 'Youtube' },
    { key: 'search', campoPrimerDato: 'primer_dato_en_search', campoMonto: 'monto_search', icono: 'bi-search', label: 'Search' },
];

// Los montos son siempre costo de marketing:
// 1. si la plataforma tiene gastos cargados (Comercial → Gastos), la suma de esos gastos;
// 2. si no, el costo de marketing por nota del presupuesto del contrato de la nota
//    (costo de marketing de la plataforma ÷ cantidad de notas del presupuesto);
// 3. si el contrato no tiene presupuesto, el monto que ya traía (guardado o costos marketing del contrato).
// contratos y presupuestos los pasa el padre (NotasCliente no los pasa: usa 1 y 3).
const IconosDistribucionConMonto = ({ nota, token, contratos, presupuestos }) => {
    const isUserEdit = useRef({});
    const Usuario = useSelector((state) => state.formulario.usuario);
    const puedeEditar = Usuario.nombre === 'Santiago Iván Rossi' || Usuario.perfil === '1';

    const [montos, setMontos] = useState(() =>
        PLATAFORMAS.reduce((acc, p) => ({ ...acc, [p.key]: nota[p.campoMonto] ?? 0 }), {})
    );
    const [primerosDatos, setPrimerosDatos] = useState(() =>
        PLATAFORMAS.reduce((acc, p) => ({ ...acc, [p.key]: nota[p.campoPrimerDato] ?? null }), {})
    );

    // Plataformas con gastos cargados: su monto se cambia desde Comercial → Gastos.
    const [conGastos, setConGastos] = useState({});
    // Plataformas cuyo gasto lo generó un plan al distribuir la nota: { meta: [presupuesto_id], … }
    const [gastosAutomaticos, setGastosAutomaticos] = useState({});
    // Plataformas con gastos cargados a mano en Comercial → Gastos: { meta: true, … }
    const [gastosManuales, setGastosManuales] = useState({});
    const [showConfirmacion, setShowConfirmacion] = useState(false);
    const [accionPendiente, setAccionPendiente] = useState(null);
    const [plataformaConfirmacion, setPlataformaConfirmacion] = useState('');

    const permisoEdicionPresupuestos = useSelector((state) => state.formulario.paginasDelUsuario?.some(permiso => permiso.nombre === "Distribucion: Edicion presupuestos") || false);
    const permisoMarcarDistribucion = useSelector((state) => state.formulario.paginasDelUsuario?.some(permiso => permiso.nombre === "Distribucion: Marcar distribucion") || false);

    // Costo de marketing por nota del presupuesto asociado al contrato de la nota
    const costoMktPorNota = useMemo(() => {
        if (!contratos || !presupuestos || nota.id_contrato == null) return null;
        const contrato = contratos.find(c => mismoId(c.id_contrato, nota.id_contrato));
        if (!contrato?.id_presupuesto) return null;
        const presupuesto = presupuestos.find(p => mismoId(p.presupuesto_id, contrato.id_presupuesto));
        if (!presupuesto) return null;
        const totales = presupuestadoPorCanal(presupuesto);
        const cantidad = cantidadNotasPresupuesto(presupuesto);
        return PLATAFORMAS.reduce((acc, p) => {
            const canal = CANALES.find(c => c.campoDistribucion === p.campoMonto);
            acc[p.key] = String(dividirEnPartes(canal ? totales[canal.id] : 0, cantidad)[0] ?? 0);
            return acc;
        }, {});
    }, [contratos, presupuestos, nota.id_contrato]);

    useEffect(() => {
        if (!costoMktPorNota) return;
        setMontos(prev => PLATAFORMAS.reduce((acc, p) => ({
            ...acc,
            [p.key]: (conGastos[p.key] || isUserEdit.current[p.key]) ? prev[p.key] : costoMktPorNota[p.key],
        }), {}));
    }, [costoMktPorNota, conGastos]);

    useEffect(() => {
        if (!token || nota.esNotaDeVideo || nota.id_generacion == null) return;
        let cancelado = false;
        obtenerGastos(token, { nota_id: nota.id_generacion })
            .then((lista) => {
                if (cancelado || !Array.isArray(lista) || lista.length === 0) return;
                const sumas = lista.reduce((acc, gasto) => {
                    const plataforma = PLATAFORMAS.find(p => p.key === String(gasto.canal || '').toLowerCase());
                    if (plataforma) acc[plataforma.key] = (acc[plataforma.key] || 0) + Number(gasto.monto || 0);
                    return acc;
                }, {});
                const redondeadas = Object.fromEntries(
                    Object.entries(sumas).map(([key, suma]) => [key, String(Math.round(suma * 100) / 100)])
                );
                const automaticos = lista.filter(esGastoDePlan).reduce((acc, gasto) => {
                    const key = String(gasto.canal || '').toLowerCase();
                    acc[key] = [...new Set([...(acc[key] || []), gasto.presupuesto_id])];
                    return acc;
                }, {});
                setConGastos(Object.fromEntries(Object.keys(sumas).map(key => [key, true])));
                setGastosAutomaticos(automaticos);
                setGastosManuales(Object.fromEntries(lista
                    .filter(gasto => !esGastoDePlan(gasto))
                    .map(gasto => [String(gasto.canal || '').toLowerCase(), true])));
                setMontos(prev => ({ ...prev, ...redondeadas }));
            })
            .catch(() => {}); // sin gastos o sin acceso: queda el monto de siempre
        return () => { cancelado = true; };
    }, [token, nota.id_generacion, nota.esNotaDeVideo]);


    useEffect(() => {
        const hayCambiosDeUsuario = PLATAFORMAS.some(p => isUserEdit.current[p.key]);
        if (!hayCambiosDeUsuario) return;

        const handler = setTimeout(() => {
            const data = {};
            PLATAFORMAS.forEach(p => {
                if (isUserEdit.current[p.key]) {
                    data[p.campoMonto] = montos[p.key];
                    isUserEdit.current[p.key] = false;
                }
            });
            editarDistribucionGeneracion(token, nota.id_generacion, data);
        }, 2000);

        return () => clearTimeout(handler);
    }, [montos, token, nota.id_generacion]);

    const marcarComoDistribuido = (plataforma) => {
        const fecha = obtenerFechaDeHoy();
        editarDistribucionGeneracion(token, nota.id_generacion, { [plataforma.campoPrimerDato]: fecha });
        setPrimerosDatos(prev => ({ ...prev, [plataforma.key]: fecha }));
    };

    // Chips de origen de los gastos: "generados automáticamente" (plan) y "cargados por comerciales".
    // Si un chip no abarca todas las plataformas con gastos, las nombra.
    const plataformasConGastos = PLATAFORMAS.filter(p => conGastos[p.key]);
    const plataformasAutomaticas = PLATAFORMAS.filter(p => gastosAutomaticos[p.key]);
    const plataformasManuales = PLATAFORMAS.filter(p => gastosManuales[p.key]);
    const presupuestosAutomaticos = [...new Set(plataformasAutomaticas.flatMap(p => gastosAutomaticos[p.key]))];
    const detallePlataformas = (lista) => (lista.length === plataformasConGastos.length
        ? '' : ` (${lista.map(p => p.label).join(', ')})`);

    const confirmarAccion = () => {
        if (accionPendiente) accionPendiente();
        setShowConfirmacion(false);
        setAccionPendiente(null);
        setPlataformaConfirmacion('');
    };

    const cancelarAccion = () => {
        setShowConfirmacion(false);
        setAccionPendiente(null);
        setPlataformaConfirmacion('');
    };

    return (
        <>
        {/* Modal de react-bootstrap: se monta en el body (portal), así no queda
            atrapado dentro de la tarjeta de la nota ni debajo del sidebar */}
        <Modal show={showConfirmacion} onHide={cancelarAccion} centered>
            <Modal.Header closeButton>
                <Modal.Title as="h5">Confirmación</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <p className="mb-0">¿Seguro que quiere marcar forzosamente la nota como distribuida en <strong>{plataformaConfirmacion}</strong>?</p>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={cancelarAccion}>Cancelar</Button>
                <Button variant="primary" onClick={confirmarAccion}>Confirmar</Button>
            </Modal.Footer>
        </Modal>
        <div className="col-3 distribucion__presupuestos">
            <div className="row p-1 distribucion__presupuestos-titulo"><strong>Costo de marketing</strong></div>
            {plataformasAutomaticas.length > 0 && (
                <div className="row p-1">
                    <span className="nd-badge nd-badge--primary text-wrap">
                        <i className="bi bi-lightning-charge-fill" aria-hidden="true"></i>
                        Gastos generados automáticamente
                        {detallePlataformas(plataformasAutomaticas)}
                        {' · plan '}{presupuestosAutomaticos.map(id => `#${id}`).join(', ')}
                    </span>
                </div>
            )}
            {plataformasManuales.length > 0 && (
                <div className="row p-1">
                    <span className="nd-badge text-wrap">
                        <i className="bi bi-person-fill" aria-hidden="true"></i>
                        Gastos cargados por comerciales
                        {detallePlataformas(plataformasManuales)}
                    </span>
                </div>
            )}
            {PLATAFORMAS.map((plataforma) => (
                <div className="row p-1 align-items-center justify-content-between distribucion__presupuesto" key={plataforma.key}>
                    <div className="col-auto d-flex align-items-center pe-0">
                        <i
                            className={`bi ${plataforma.icono} fs-5 me-1 ` + obtenerColorDeEstadoDistribucionDeNota(primerosDatos[plataforma.key])}
                            role={(permisoMarcarDistribucion && primerosDatos[plataforma.key] == null) ? 'button' : undefined}
                            onClick={ permisoMarcarDistribucion ? () => {
                                    if (primerosDatos[plataforma.key] == null) {
                                        setAccionPendiente(() => () => marcarComoDistribuido(plataforma));
                                        setPlataformaConfirmacion(plataforma.label);
                                        setShowConfirmacion(true);
                                    }
                                } : undefined 
                            }
                        ></i>
                        <strong>{plataforma.label}:</strong>
                    </div>
                    <div className="col-6">
                        <input
                            type="text"
                            inputMode="decimal"
                            className="form-control form-control-sm text-center"
                            placeholder={plataforma.label}
                            value={montos[plataforma.key]}
                            readOnly={!permisoEdicionPresupuestos || conGastos[plataforma.key]}
                            title={gastosAutomaticos[plataforma.key]
                                ? 'Incluye un gasto generado automáticamente por el plan: se cambia desde Comercial → Gastos'
                                : conGastos[plataforma.key] ? 'Suma de los gastos de la nota: se cambia desde Comercial → Gastos' : undefined}
                            onChange={(e) => {
                                if (!puedeEditar || conGastos[plataforma.key]) return;
                                const valor = e.target.value;
                                if (!/^\d*\.?\d*$/.test(valor)) return;
                                isUserEdit.current[plataforma.key] = true;
                                setMontos(prev => ({ ...prev, [plataforma.key]: valor }));
                            }}
                        />
                    </div>
                </div>
            ))}
        </div>
        </>
    );
};

export default IconosDistribucionConMonto;
