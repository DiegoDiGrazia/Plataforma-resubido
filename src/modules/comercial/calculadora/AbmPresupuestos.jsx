import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Button, Form, Modal } from 'react-bootstrap';
import { obtenerPresupuestosPorUser, eliminarPresupuesto, cambiarEstadoPresupuesto, subirArchivoPresupuesto } from '@/api/presupuestosApi';
import FileInput from '@/shared/components/form/FileInput';
import SelectorConBuscador from '@/shared/components/form/SelectorConBuscador';
import InputNumerico from '@/shared/components/form/InputNumerico';
import { obtenerComisionistas } from '@/api/apisUsuarios';
import { obtenerGeo } from '@/api/geosApi';
import { obtenerClientes } from '@/api/apis'; 
import { formatearFecha, formatearMoneda, formatearUsd } from '@/shared/utils/funcionesVarias';
import DropdownFiltro from '@/shared/components/form/DropdownFiltro';
import SelectorFecha from '@/shared/components/form/SelectorFecha';
import FiltrosMobile from '@/shared/components/form/FiltrosMobile';
import useEsMobile from '@/shared/hooks/useEsMobile';
import { ToastContainer } from 'react-toastify';
import { toastExito, toastError } from '@/shared/utils/toastify/toastify.jsx';
import {
    claseBadgeEstado,
    textoEstado,
    estaEnRevision,
    estaConfirmado,
    estaAprobado,
    ESTADO_CONFIRMADO,
    ESTADO_EN_REVISION,
    condicionesDePresupuesto,
    ordenCompraDePresupuesto,
    esPlan,
    comisionistasDePresupuesto,
    camposComisionistas,
    MAX_COMISIONISTAS,
} from '@/shared/utils/presupuestoContrato';
import './AbmPresupuestos.css';

const AbmPresupuestos = ({ onEditar }) => {
    const navigate = useNavigate();
    const [presupuestos, setPresupuestos] = useState([]);
    const [paises, setPaises] = useState([]);
    const [clientesList, setClientesList] = useState([]);
    const [comisionistas, setComisionistas] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [presupuestoAbierto, setPresupuestoAbierto] = useState(null); 
    const [cambiandoEstadoId, setCambiandoEstadoId] = useState(null);
    // Modal de Confirmar: condiciones del contrato + orden de compra
    const [aConfirmar, setAConfirmar] = useState(null);
    const [confirmando, setConfirmando] = useState(false);

    const [busqueda, setBusqueda] = useState("");
    const [fechaDesde, setFechaDesde] = useState("");
    const [fechaHasta, setFechaHasta] = useState("");
    const [filtroUsuario, setFiltroUsuario] = useState("Todos");    
    const [presupuestoAEliminar, setPresupuestoAEliminar] = useState(null);
    const [eliminando, setEliminando] = useState(false);    
    const TOKEN = useSelector((state) => state.formulario.token);
    const usuario_id = useSelector((state) => state.formulario.usuario?.id);
    // Filtro de cuenta propio de esta pantalla (no toca la cuenta global de Redux). "" = todas
    const [filtroClienteId, setFiltroClienteId] = useState("");
    const esMobile = useEsMobile();

    useEffect(() => {
        const fetchData = async () => {
          if (!usuario_id) return;
          setCargando(true);
          try {
            const [respuestaTodos, dataGeo, dataClientes, dataComisionistas] = await Promise.all([
              obtenerPresupuestosPorUser(TOKEN, null), 
              obtenerGeo().catch(() => null),
              obtenerClientes(TOKEN),
              obtenerComisionistas(TOKEN).catch(() => null)
            ]);
            if (!Array.isArray(dataComisionistas)) toastError("No se pudo cargar la lista de comisionistas");
            setComisionistas(Array.isArray(dataComisionistas) ? dataComisionistas : []);

            setPresupuestos(respuestaTodos || []);
            setPaises(Array.isArray(dataGeo) ? dataGeo : []);
            setClientesList(dataClientes || []);
          } catch (error) {
            console.error("Error al obtener los datos", error);
          } finally {
            setCargando(false);
          }
        };

        fetchData();

    }, [TOKEN, usuario_id]);

    const handleEliminarPresupuesto = async () => {
        if (estaAprobado(presupuestoAEliminar)) {
            toastError("El presupuesto está aprobado y no se puede eliminar.");
            setPresupuestoAEliminar(null);
            return;
        }
        setEliminando(true);
        try {
            await eliminarPresupuesto(TOKEN, presupuestoAEliminar.presupuesto_id);
            toastExito("Presupuesto eliminado correctamente");
            setPresupuestos(prev => prev.filter(p => p.presupuesto_id !== presupuestoAEliminar.presupuesto_id));
            setPresupuestoAEliminar(null);
        } catch {
            toastError("No se pudo eliminar el presupuesto");
        } finally {
            setEliminando(false);
        }
    }

    // En revisión ⇄ Confirmado (el cliente dio el OK). Aprobado lo pone el contrato.
    const cambiarEstado = async (presupuesto, estado) => {
        setCambiandoEstadoId(presupuesto.presupuesto_id);
        try {
            await cambiarEstadoPresupuesto(TOKEN, presupuesto.presupuesto_id, estado);
            setPresupuestos(prev => prev.map(p => (
                p.presupuesto_id === presupuesto.presupuesto_id ? { ...p, estado } : p
            )));
            toastExito(estado === ESTADO_CONFIRMADO
                ? `Presupuesto #${presupuesto.presupuesto_id} confirmado`
                : `Presupuesto #${presupuesto.presupuesto_id} volvió a revisión`);
        } catch {
            toastError("No se pudo cambiar el estado del presupuesto");
        } finally {
            setCambiandoEstadoId(null);
        }
    };

    const abrirConfirmar = (presupuesto) => setAConfirmar({
        presupuesto,
        ...condicionesDePresupuesto(presupuesto),
        es_plan: esPlan(presupuesto),
        comisionistas: comisionistasDePresupuesto(presupuesto),
        archivo: null,
    });

    // Confirmar = el cliente dio el OK. Se guardan las condiciones que después precargan el
    // contrato y, si hay, se sube la orden de compra (su URL vuelve en presupuesto.orden_compra).
    // Comisionistas del modal Confirmar: [{ id, porcentaje }], hasta MAX_COMISIONISTAS
    const nombreComisionista = (id) => comisionistas.find((c) => String(c.id) === String(id))?.nombre || `Comisionista #${id}`;
    const agregarComisionista = (opcion) => setAConfirmar((c) => (
        c.comisionistas.length >= MAX_COMISIONISTAS || c.comisionistas.some((x) => x.id === String(opcion.id))
            ? c
            : { ...c, comisionistas: [...c.comisionistas, { id: String(opcion.id), porcentaje: '0' }] }
    ));
    const cambiarPorcentajeComisionista = (id, porcentaje) => setAConfirmar((c) => ({
        ...c, comisionistas: c.comisionistas.map((x) => (x.id === id ? { ...x, porcentaje } : x)),
    }));
    const quitarComisionista = (id) => setAConfirmar((c) => ({
        ...c, comisionistas: c.comisionistas.filter((x) => x.id !== id),
    }));

    const confirmarPresupuesto = async () => {
        const { presupuesto, archivo, requiere_pago_sellos, lleva_certificacion, aprueba_sin_orden, es_plan } = aConfirmar;
        const comisionistasConfirmados = camposComisionistas(aConfirmar.comisionistas);
        setConfirmando(true);
        try {
            if (archivo && !aprueba_sin_orden) {
                try {
                    await subirArchivoPresupuesto(TOKEN, presupuesto.presupuesto_id, archivo);
                } catch {
                    toastError("No se pudo subir la orden de compra. El presupuesto no se confirmó.");
                    return;
                }
            }
            await cambiarEstadoPresupuesto(TOKEN, presupuesto.presupuesto_id, ESTADO_CONFIRMADO, {
                requiere_pago_sellos, lleva_certificacion, aprueba_sin_orden, es_plan,
                ...comisionistasConfirmados,
            });
            toastExito(`Presupuesto #${presupuesto.presupuesto_id} confirmado`);
            setAConfirmar(null);
            // Recarga para traer el estado y la URL de la orden de compra
            const actualizados = await obtenerPresupuestosPorUser(TOKEN, null).catch(() => null);
            if (actualizados) setPresupuestos(actualizados);
            else setPresupuestos(prev => prev.map(p => (
                p.presupuesto_id === presupuesto.presupuesto_id
                    ? { ...p, estado: ESTADO_CONFIRMADO, requiere_pago_sellos, lleva_certificacion, aprueba_sin_orden, es_plan, ...comisionistasConfirmados }
                    : p
            )));
        } catch {
            toastError("No se pudo confirmar el presupuesto");
        } finally {
            setConfirmando(false);
        }
    };

  const toggleAccordion = (id) => {
    setPresupuestoAbierto(prev => (prev === id ? null : id));
  };

  const obtenerNombreCliente = (id) => {
    if (!clientesList.length) return `Cuenta #${id}`;
    const cliente = clientesList.find(c => String(c.id) === String(id));
    return cliente ? cliente.name : `Cuenta #${id}`;
  };

  const obtenerNombresGeo = (pais_id, prov_id, mun_id) => {
    if (!pais_id) return 'Alcance General';
    
    let nombres = [];
    const pais = paises.find(p => String(p.pais_id) === String(pais_id));
    
    if (pais) {
      nombres.push(pais.nombre);
      if (prov_id) {
        const prov = pais.provincias?.find(pr => String(pr.provincia_id) === String(prov_id));
        if (prov) {
          nombres.push(prov.nombre);
          if (mun_id) {
            const mun = prov.municipios?.find(m => String(m.municipio_id) === String(mun_id));
            if (mun) {
              nombres.push(mun.nombre);
            }
          }
        }
      }
    }
    return nombres.length > 0 ? nombres.join(' > ') : 'Alcance General';
  };

  const ordenarProductos = (productos) => {
    if (!productos) return [];
    const ordenRequerido = ["dv360", "Meta", "Youtube", "X", "Search"];
    return [...productos].sort((a, b) => {
      let indexA = ordenRequerido.indexOf(a.producto);
      let indexB = ordenRequerido.indexOf(b.producto);
      indexA = indexA === -1 ? 99 : indexA;
      indexB = indexB === -1 ? 99 : indexB;
      return indexA - indexB;
    });
  };

  const presupuestosFiltrados = presupuestos.filter((p) => {
    const textoBusqueda = busqueda.toLowerCase();
    const coincideBusqueda = !textoBusqueda || 
        String(p.presupuesto_id).includes(textoBusqueda) || 
        (p.descripcion && p.descripcion.toLowerCase().includes(textoBusqueda));

    const coincideCliente = !filtroClienteId || String(p.cliente_id) === String(filtroClienteId);

    const coincideUsuario = filtroUsuario === "Todos" || String(p.usuario_id) === String(usuario_id);

    let coincideFechas = true;
    if (p.created_at) {
        const fechaCortaP = p.created_at.substring(0, 10);
        if (fechaDesde && fechaCortaP < fechaDesde) coincideFechas = false;
        if (fechaHasta && fechaCortaP > fechaHasta) coincideFechas = false;
    }

    return coincideBusqueda && coincideCliente && coincideFechas && coincideUsuario;
  });

  // ---------- Filtros: en desktop van en línea; en mobile, en el panel de FiltrosMobile ----------
  const fechaCorta = (fecha) => fecha ? fecha.split('-').reverse().slice(0, 2).join('/') : '…';

  const clientesOrdenados = [...clientesList].sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  const nombreClienteFiltro = filtroClienteId
    ? clientesList.find((c) => String(c.id) === String(filtroClienteId))?.name ?? ''
    : '';

  // Un chip naranja por cada filtro fuera de su valor por defecto
  const chipsFiltros = [
    (fechaDesde || fechaHasta) && { clave: 'fecha', texto: `${fechaCorta(fechaDesde)} → ${fechaCorta(fechaHasta)}`, limpiar: () => { setFechaDesde(''); setFechaHasta(''); } },
    nombreClienteFiltro && { clave: 'cliente', texto: `Cuenta: ${nombreClienteFiltro}`, limpiar: () => setFiltroClienteId('') },
    filtroUsuario !== 'Todos' && { clave: 'usuario', texto: filtroUsuario, limpiar: () => setFiltroUsuario('Todos') },
  ].filter(Boolean);

  const buscador = (
    <div className="input-group search-input-container">
      <input
        type="text"
        className="form-control border-end-0"
        placeholder="Buscar ID o nombre..."
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />
      <span className="input-group-text bg-white border-start-0 text-muted">
        <i className="bi bi-search" aria-hidden="true"></i>
      </span>
    </div>
  );

  const campoFecha = (
    <SelectorFecha
      label="Fecha"
      desde={fechaDesde}
      hasta={fechaHasta}
      onChangeDesde={setFechaDesde}
      onChangeHasta={setFechaHasta}
      bloque={esMobile}
    />
  );

  const campoCliente = (
    <div className="selector-cliente-container">
      <DropdownFiltro
        label="Cuenta"
        valorActual={nombreClienteFiltro || 'Todas'}
        opciones={['Todas', ...clientesOrdenados.map((c) => c.name)]}
        onChange={(nombre) => setFiltroClienteId(
          nombre === 'Todas' ? '' : (clientesOrdenados.find((c) => c.name === nombre)?.id ?? '')
        )}
        mostrarBuscador={true}
      />
    </div>
  );

  const campoUsuario = (
    <div className='abmPresupuestos__campo'>
      <DropdownFiltro
        label="Usuario"
        valorActual={filtroUsuario}
        opciones={["Todos", "Mis Presupuestos"]}
        onChange={setFiltroUsuario}
      />
    </div>
  );

  return (
    <div className="abmPresupuestos nd-px-page pb-4">

      {esMobile ? (
        <FiltrosMobile className="mb-4" buscador={buscador} chips={chipsFiltros}>
          {campoFecha}
          {campoCliente}
          {campoUsuario}
        </FiltrosMobile>
      ) : (
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 p-3 filtros-container shadow-sm gap-3">
          {buscador}
          <div className="d-flex flex-wrap align-items-center gap-3">
            {campoFecha}
            {campoCliente}
            {campoUsuario}
          </div>
        </div>
      )}

      {/* RESULTADOS */}
      {cargando ? (
        <div className="text-center text-muted my-5">
            <div className="spinner-border spinner-orange mb-2" role="status">
                <span className="visually-hidden">Loading...</span>
            </div>
            <p>Cargando presupuestos...</p>
        </div>
      ) : presupuestos.length === 0 ? (
        <div className="text-center text-muted my-5 p-5 border rounded bg-light">
            <i className="bi bi-folder2-open fs-1 mb-3 text-secondary"></i>
            <h5>No hay presupuestos guardados aún</h5>
            <p>Usá la calculadora para crear y guardar tu primer presupuesto.</p>
        </div>
      ) : presupuestosFiltrados.length === 0 ? (
        <div className="text-center text-muted my-5 p-5 border rounded bg-light">
            <i className="bi bi-search fs-1 mb-3 text-secondary"></i>
            <h5>Sin resultados</h5>
            <p>No se encontraron presupuestos que coincidan con los filtros seleccionados.</p>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
            {presupuestosFiltrados.map((p) => {
                const isOpen = presupuestoAbierto === p.presupuesto_id;
                const productosOrdenados = ordenarProductos(p.productos);

                let totalAlcance = 0;
                let totalImpresiones = 0;
                let totalCostoMktNota = 0;
                let totalCostoMkt = 0;
                let totalCostoFee = 0;
                let totalPrecioVenta = 0;
                
                let totalCostoMktNotaUsd = 0;
                let totalCostoMktUsd = 0;
                let totalCostoFeeUsd = 0;
                let totalPrecioVentaUsd = 0;

                productosOrdenados.forEach(prod => {
                    totalAlcance += Number(prod.alcance || 0);
                    if (prod.costo_unitario_tipo !== 'CPC') {
                        totalImpresiones += Number(prod.unidades || 0) * 1000;
                    }
                    totalCostoMktNota += Number(prod.costo_x_nota || 0);
                    totalCostoMkt += Number(prod.costo_marketing || 0);
                    totalCostoFee += Number(prod.costo_marketing_fee || 0);
                    totalPrecioVenta += Number(prod.precio_venta || 0);

                    totalCostoMktNotaUsd += Number(prod.costo_x_nota_usd || 0);
                    totalCostoMktUsd += Number(prod.costo_marketing_usd || 0);
                    totalCostoFeeUsd += Number(prod.costo_marketing_fee_usd || 0);
                    totalPrecioVentaUsd += p.valor_usd > 0 ? Number(prod.precio_venta) / Number(p.valor_usd) : 0;
                });

                return (
                <div className="card shadow-sm border-0 rounded-3 nd-hover-elevate" key={p.presupuesto_id}>
                    
                    <div className="card-body p-4">
                        <div className="row align-items-center">
                            
                            <div className="col-12 col-xl-3 mb-4 mb-xl-0">
                                <div className="d-flex align-items-center gap-2 mb-2">
                                    <span className="badge bg-light text-dark border">#{p.presupuesto_id}</span>
                                    <h5 className="fw-bold mb-0 text-truncate text-orange" title={p.descripcion}>
                                        {p.descripcion}
                                    </h5>
                                </div>
                                <div className="d-flex flex-wrap gap-2 mb-2">
                                    <span className={claseBadgeEstado(p)}>{textoEstado(p)}</span>
                                    {esPlan(p) && <span className="badge bg-light text-dark border">Plan</span>}
                                </div>
                                <div className="text-muted small mb-1">
                                    <i className="bi bi-person me-1"></i> {obtenerNombreCliente(p.cliente_id)}
                                </div>
                                <div className="text-muted small">
                                    <i className="bi bi-calendar3 me-1"></i> Creado {formatearFecha(p.created_at)}
                                </div>
                            </div>

                            <div className="col-12 col-xl-7 mb-4 mb-xl-0">
                                <div className="d-flex flex-wrap justify-content-xl-center gap-3 gap-xl-4 bg-light p-3 rounded">
                                    <div className="text-center">
                                        <span className="metric-label d-block fw-semibold text-muted">Valor USD</span>
                                        <span className="fw-bold fs-5 text-dark">${p.valor_usd}</span>
                                    </div>
                                    <div className="text-center metric-divider ps-md-3">
                                        <span className="metric-label d-block fw-semibold text-muted">Rentabilidad</span>
                                        <span className="fw-bold fs-5">{p.rentabilidad}%</span>
                                    </div>
                                    <div className="text-center metric-divider ps-md-3">
                                        <span className="metric-label d-block fw-semibold text-muted">% Fee</span>
                                        <span className="fw-bold fs-5 text-dark">{p.fee_agencia}%</span>
                                    </div>
                                    <div className="text-center metric-divider ps-md-3">
                                        <span className="metric-label d-block fw-semibold text-muted">Alcance</span>
                                        <span className="fw-bold fs-5 text-dark">{p.usuarios_x_nota}</span>
                                    </div>
                                    <div className="text-center metric-divider ps-md-3">
                                        <span className="metric-label d-block fw-semibold text-muted">Notas</span>
                                        <span className="fw-bold fs-5 text-dark">{p.notas}</span>
                                    </div>
                                </div>
                                
                                <div className="mt-3 text-muted small text-xl-center fw-medium">
                                    <i className="bi bi-geo-alt-fill me-1 text-orange"></i> 
                                    {obtenerNombresGeo(p.pais_id, p.provincia_id, p.municipio_id)}
                                </div>
                            </div>

                            <div className="col-12 col-xl-2 d-flex flex-column justify-content-xl-center gap-2 mb-4">
                                {/* Aprobado = ya tiene contrato: no se puede editar */}
                                {estaAprobado(p) ? (
                                    <span className="nd-text-secondary nd-text-sm text-center">
                                        <i className="bi bi-lock-fill me-1" aria-hidden="true"></i>
                                        Aprobado: no se puede editar
                                    </span>
                                ) : (
                                    <button
                                        className="col-12 btn btn-primary btn-sm fw-bold w-100 w-xl-auto"
                                        onClick={() => onEditar(p)}
                                    >
                                        <i className="bi bi-pencil-square me-1"></i> Editar Presupuesto
                                    </button>
                                )}
                                <button
                                    className="col-12 btn btn-outline-secondary btn-sm fw-bold w-100 w-xl-auto"
                                    onClick={() => navigate(`/comercial/gastos?cliente=${p.cliente_id}&presupuesto=${p.presupuesto_id}`)}
                                >
                                    <i className="bi bi-receipt me-1"></i> Ver gastos
                                </button>
                                {estaEnRevision(p) && (
                                    <button
                                        className="col-12 btn btn-outline-primary btn-sm fw-bold w-100 w-xl-auto"
                                        title="El cliente dio el OK: queda listo para asignarlo a un contrato"
                                        disabled={cambiandoEstadoId === p.presupuesto_id}
                                        onClick={() => abrirConfirmar(p)}
                                    >
                                        <i className="bi bi-check2-circle me-1"></i> Confirmar
                                    </button>
                                )}
                                {estaConfirmado(p) && (
                                    <button
                                        className="col-12 btn btn-outline-secondary btn-sm fw-bold w-100 w-xl-auto"
                                        disabled={cambiandoEstadoId === p.presupuesto_id}
                                        onClick={() => cambiarEstado(p, ESTADO_EN_REVISION)}
                                    >
                                        <i className="bi bi-arrow-counterclockwise me-1"></i> Volver a revisión
                                    </button>
                                )}
                                {/* Aprobado = asociado a un contrato: no se puede eliminar */}
                                {!estaAprobado(p) && (
                                <button
                                    className="col-12 btn btn-danger btn-sm fw-bold w-100 w-xl-auto"
                                    title="Eliminar presupuesto"
                                    onClick={() => setPresupuestoAEliminar(p)}
                                >
                                    <i className="bi bi-trash"></i> Eliminar Presupuesto
                                </button>
                                )}
                            </div>

                        </div>
                    </div>

                    <div className="border-top">
                        <button 
                            className={`accordion-button-custom py-3 px-4 fw-semibold ${isOpen ? 'open' : ''}`} 
                            onClick={() => toggleAccordion(p.presupuesto_id)}
                        >
                            <span>
                                <i className="bi bi-collection me-2"></i> 
                                Ver detalle por Plataformas ({productosOrdenados.length})
                            </span>
                            <i className="bi bi-chevron-down text-dark"></i>
                        </button>
                        
                        <div className={`react-collapse ${isOpen ? 'show' : ''}`}>
                            <div className="react-collapse-inner">
                                <div className="p-0 bg-white">
                                    {productosOrdenados.length > 0 ? (
                                        <>
                                            {productosOrdenados.map((prod, i) => {
                                                const pvUsd = p.valor_usd > 0 ? Number(prod.precio_venta) / Number(p.valor_usd) : 0;

                                                return (
                                                <div key={i} className="border-bottom p-4">
                                                    <div className="row align-items-center">
                                                        
                                                        <div className="col-12 col-xl-2 mb-3 mb-xl-0">
                                                            <strong className="text-orange d-block fs-5 mb-1">{prod.producto}</strong>
                                                        </div>
                                                        
                                                        <div className="col-12 col-xl-10">
                                                            {prod.costo_unitario_tipo === 'CPC' ? (
                                                                <div className="d-flex text-muted align-items-center w-100 flex-wrap">
                                                                    
                                                                    <div className="text-center px-2 flex-fill d-flex flex-column justify-content-start pt-1">
                                                                        <span className="d-block metric-label fw-semibold text-dark">CPC</span>
                                                                        <span>${prod.costo_unitario_manual}</span>
                                                                    </div>
                                                                    <div className="text-center px-2 flex-fill metric-divider ps-md-3 d-flex flex-column justify-content-start pt-1">
                                                                        <span className="d-block metric-label fw-semibold text-dark">Clics</span>
                                                                        <span>{prod.unidades}</span>
                                                                    </div>
                                                                    <div className="text-center px-2 flex-fill metric-divider ps-md-3 d-flex flex-column justify-content-start pt-1">
                                                                        <span className="d-block metric-label fw-semibold text-dark">% Rentabilidad</span>
                                                                        <span>{prod.rentabilidad_personalizada}%</span>
                                                                    </div>
                                                                    
                                                                    <div className="text-center px-2 flex-fill metric-divider ps-md-3 d-flex flex-column h-100">
                                                                        <div className="pb-2 mb-2 border-bottom">
                                                                            <span className="d-block metric-label fw-semibold text-dark">Costo en pesos</span>
                                                                            <span>{formatearMoneda(prod.costo_marketing)}</span>
                                                                        </div>
                                                                        <div className="mt-auto pt-1">
                                                                            <span className="text-muted opacity-75">{formatearUsd(prod.costo_marketing_usd)}</span>
                                                                        </div>
                                                                    </div>
                                                                    
                                                                    <div className="text-center px-2 flex-fill metric-divider ps-md-3 d-flex flex-column h-100">
                                                                        <div className="pb-2 mb-2 border-bottom">
                                                                            <span className="d-block metric-label fw-semibold text-dark">Costo con Fee</span>
                                                                            <span>{formatearMoneda(prod.costo_marketing_fee)}</span>
                                                                        </div>
                                                                        <div className="mt-auto pt-1">
                                                                            <span className="text-muted opacity-75">{formatearUsd(prod.costo_marketing_fee_usd)}</span>
                                                                        </div>
                                                                    </div>
                                                                    
                                                                    <div className="text-center px-2 flex-fill metric-divider ps-md-3 d-flex flex-column h-100">
                                                                        <div className="pb-2 mb-2 border-bottom">
                                                                            <span className="d-block metric-label fw-bold text-orange">Precio Venta</span>
                                                                            <span className="fw-bold fs-6 text-dark">{formatearMoneda(prod.precio_venta)}</span>
                                                                        </div>
                                                                        <div className="mt-auto pt-1">
                                                                            <span className="text-dark fw-bold">{formatearUsd(pvUsd)}</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="d-flex text-muted align-items-center w-100 flex-wrap">
                                                                    
                                                                    <div className="text-center px-1 flex-fill d-flex flex-column justify-content-start pt-1">
                                                                        <span className="metric-label fw-semibold text-dark">CPM</span>
                                                                        <span>${prod.costo_unitario_manual}</span>
                                                                    </div>
                                                                    <div className="text-center px-1 flex-fill d-flex flex-column justify-content-start pt-1">
                                                                        <span className="metric-label fw-semibold text-dark">Inversión</span>
                                                                        <span>{prod.porcentaje_inversion * 100}%</span>
                                                                    </div>
                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1">
                                                                        <span className="d-block metric-label fw-semibold text-dark">Alcance</span>
                                                                        <span>{prod.alcance}</span>
                                                                    </div>
                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1">
                                                                        <span className="d-block metric-label fw-semibold text-dark">Frecuencia</span>
                                                                        <span>{prod.factor}</span>
                                                                    </div>
                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1">
                                                                        <span className="d-block metric-label fw-semibold text-dark">Impresiones</span>
                                                                        <span>{prod.unidades * 1000}</span>
                                                                    </div>
                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1">
                                                                        <span className="d-block metric-label fw-semibold text-dark">% Rentab</span>
                                                                        <span>{prod.rentabilidad_personalizada}%</span>
                                                                    </div>
                                                                    
                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                        <div className="pb-2 mb-2 border-bottom">
                                                                            <span className="d-block metric-label fw-semibold text-dark">Costo Nota</span>
                                                                            <span>{formatearMoneda(prod.costo_x_nota)}</span>
                                                                        </div>
                                                                        <div className="mt-auto pt-1">
                                                                            <span className="text-muted opacity-75">{formatearUsd(prod.costo_x_nota_usd)}</span>
                                                                        </div>
                                                                    </div>

                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                        <div className="pb-2 mb-2 border-bottom">
                                                                            <span className="d-block metric-label fw-semibold text-dark">Costo Mkt</span>
                                                                            <span>{formatearMoneda(prod.costo_marketing)}</span>
                                                                        </div>
                                                                        <div className="mt-auto pt-1">
                                                                            <span className="text-muted opacity-75">{formatearUsd(prod.costo_marketing_usd)}</span>
                                                                        </div>
                                                                    </div>

                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                        <div className="pb-2 mb-2 border-bottom">
                                                                            <span className="d-block metric-label fw-semibold text-dark">Costo c/Fee</span>
                                                                            <span>{formatearMoneda(prod.costo_marketing_fee)}</span>
                                                                        </div>
                                                                        <div className="mt-auto pt-1">
                                                                            <span className="text-muted opacity-75">{formatearUsd(prod.costo_marketing_fee_usd)}</span>
                                                                        </div>
                                                                    </div>

                                                                    <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                        <div className="pb-2 mb-2 border-bottom">
                                                                            <span className="d-block metric-label fw-bold text-orange">Precio Venta</span>
                                                                            <span className="fw-bold fs-6 text-dark">{formatearMoneda(prod.precio_venta)}</span>
                                                                        </div>
                                                                        <div className="mt-auto pt-1">
                                                                            <span className="text-dark fw-bold">{formatearUsd(pvUsd)}</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )})}
                                            
                                            {/* FILA DE TOTALES */}
                                            <div className="bg-light p-4 rounded-bottom">
                                                <div className="row align-items-center">
                                                    <div className="col-12 col-xl-2 mb-3 mb-xl-0">
                                                        <strong className="text-dark d-block fs-5">Totales</strong>
                                                    </div>
                                                    <div className="col-12 col-xl-10">
                                                        <div className="d-flex text-muted align-items-stretch w-100 flex-wrap">
                                                            
                                                            <div className="text-center px-1 flex-fill d-flex flex-column justify-content-start pt-1 opacity-0"><span className="metric-label">CPM</span><span>-</span></div>
                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1">
                                                                <span className="d-block metric-label fw-semibold text-dark">Alcance</span>
                                                                <span className="fw-bold text-dark">{totalAlcance}</span>
                                                            </div>
                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1 opacity-0"><span className="metric-label">Frec</span><span>-</span></div>
                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1">
                                                                <span className="d-block metric-label fw-semibold text-dark">Impresiones</span>
                                                                <span className="fw-bold text-dark">{totalImpresiones}</span>
                                                            </div>
                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column justify-content-start pt-1 opacity-0"><span className="metric-label">% Rent</span><span>-</span></div>
                                                            
                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                <div className="pb-2 mb-2 border-bottom">
                                                                    <span className="d-block metric-label fw-semibold text-dark">Costo Nota</span>
                                                                    <span className="fw-bold text-dark">{formatearMoneda(totalCostoMktNota)}</span>
                                                                </div>
                                                                <div className="mt-auto pt-1">
                                                                    <span className="fw-bold text-dark">{formatearUsd(totalCostoMktNotaUsd)}</span>
                                                                </div>
                                                            </div>

                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                <div className="pb-2 mb-2 border-bottom">
                                                                    <span className="d-block metric-label fw-semibold text-dark">Costo Mkt</span>
                                                                    <span className="fw-bold text-dark">{formatearMoneda(totalCostoMkt)}</span>
                                                                </div>
                                                                <div className="mt-auto pt-1">
                                                                    <span className="fw-bold text-dark">{formatearUsd(totalCostoMktUsd)}</span>
                                                                </div>
                                                            </div>

                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                <div className="pb-2 mb-2 border-bottom">
                                                                    <span className="d-block metric-label fw-semibold text-dark">Costo c/Fee</span>
                                                                    <span className="fw-bold text-dark">{formatearMoneda(totalCostoFee)}</span>
                                                                </div>
                                                                <div className="mt-auto pt-1">
                                                                    <span className="fw-bold text-dark">{formatearUsd(totalCostoFeeUsd)}</span>
                                                                </div>
                                                            </div>

                                                            <div className="text-center px-1 flex-fill metric-divider ps-md-2 d-flex flex-column h-100">
                                                                <div className="pb-2 mb-2 border-bottom">
                                                                    <span className="d-block metric-label fw-bold text-orange">Precio Venta</span>
                                                                    <span className="fw-bold fs-6 text-dark">{formatearMoneda(totalPrecioVenta)}</span>
                                                                </div>
                                                                <div className="mt-auto pt-1">
                                                                    <span className="fw-bold text-dark">{formatearUsd(totalPrecioVentaUsd)}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="text-center text-muted py-4">Sin plataformas asignadas</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                );
            })}
        </div>
      )}
      {/* FUNCIÓN Y MODAL DE ELIMINAR */}
      {presupuestoAEliminar && (
        <div className="modal fade show d-block bg-dark bg-opacity-50" tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="modal-title fw-bold text-danger">
                  <i className="bi bi-exclamation-triangle-fill me-2"></i>
                  Eliminar Presupuesto
                </h5>
                <button type="button" className="btn-close" onClick={() => setPresupuestoAEliminar(null)} disabled={eliminando}></button>
              </div>
              <div className="modal-body">
                <p className="mb-0 text-muted">
                  ¿Estás seguro de que querés eliminar el presupuesto <strong className="text-dark">#{presupuestoAEliminar.presupuesto_id}</strong>?
                </p>
                <div className="bg-light p-3 rounded mt-3 text-muted small">
                  <span className="d-block mb-1"><strong>Nombre:</strong> {presupuestoAEliminar.descripcion}</span>
                  <span className="d-block"><strong>Cliente:</strong> {obtenerNombreCliente(presupuestoAEliminar.cliente_id)}</span>
                </div>
                <p className="mt-3 mb-0 small text-danger fw-semibold">Esta acción no se puede deshacer.</p>
              </div>
              <div className="modal-footer border-top-0 pt-0">
                <button 
                  className="btn btn-secondary fw-bold" 
                  onClick={() => setPresupuestoAEliminar(null)}
                  disabled={eliminando}
                >
                  Cancelar
                </button>
                <button 
                  className="btn btn-danger fw-bold px-4" 
                  disabled={eliminando}
                  onClick={handleEliminarPresupuesto}
                >
                  {eliminando ? (
                    <><span className="spinner-border spinner-border-sm me-2"></span>Eliminando...</>
                  ) : (
                    "Sí, eliminar"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmar: condiciones que precargan el contrato */}
      <Modal show={Boolean(aConfirmar)} onHide={() => !confirmando && setAConfirmar(null)} centered>
        <Modal.Header closeButton={!confirmando}>
          <Modal.Title>Confirmar presupuesto #{aConfirmar?.presupuesto.presupuesto_id}</Modal.Title>
        </Modal.Header>
        {aConfirmar && (
          <Modal.Body>
            <p className="nd-text-secondary">
              El cliente dio el OK. Estas condiciones se precargan en el contrato que se cree con este presupuesto.
            </p>
            <Form.Check
              id="confirmar-sellos"
              className="mb-2"
              label="Requiere pago de sellos"
              checked={aConfirmar.requiere_pago_sellos}
              onChange={(e) => setAConfirmar((c) => ({ ...c, requiere_pago_sellos: e.target.checked }))}
            />
            <Form.Check
              id="confirmar-certificacion"
              className="mb-2"
              label="Lleva certificación"
              checked={aConfirmar.lleva_certificacion}
              onChange={(e) => setAConfirmar((c) => ({ ...c, lleva_certificacion: e.target.checked }))}
            />
            <Form.Check
              id="confirmar-sin-orden"
              className="mb-2"
              label="El contrato se aprueba sin orden"
              checked={aConfirmar.aprueba_sin_orden}
              onChange={(e) => setAConfirmar((c) => ({ ...c, aprueba_sin_orden: e.target.checked }))}
            />
            <Form.Check
              id="confirmar-plan"
              className="mb-1"
              label="Es un plan"
              checked={aConfirmar.es_plan}
              onChange={(e) => setAConfirmar((c) => ({ ...c, es_plan: e.target.checked }))}
            />
            <p className="nd-text-secondary nd-text-sm mb-2">
              No hace falta cargar los gastos: cada nota del cliente que se envíe a distribuir genera su gasto
              con el costo de marketing del presupuesto dividido por la cantidad de notas.
            </p>
            <div className="mb-3">
              {aConfirmar.comisionistas.length < MAX_COMISIONISTAS && (
                <SelectorConBuscador
                  title={`Comisionistas (máx. ${MAX_COMISIONISTAS})`}
                  options={comisionistas.filter((c) => !aConfirmar.comisionistas.some((x) => x.id === String(c.id)))}
                  selectedOption={''}
                  onSelect={agregarComisionista}
                />
              )}
              {aConfirmar.comisionistas.map((c) => (
                <div key={c.id} className="d-flex align-items-center gap-2 mt-2">
                  <span className="flex-grow-1">{nombreComisionista(c.id)}</span>
                  <InputNumerico
                    selectedValue={c.porcentaje}
                    isPercentual={true}
                    isDecimal={true}
                    min={0}
                    max={99.9}
                    onSelect={(valor) => cambiarPorcentajeComisionista(c.id, valor)}
                  />
                  <Button variant="link" aria-label="Quitar comisionista" onClick={() => quitarComisionista(c.id)}>
                    <i className="bi bi-x-lg"></i>
                  </Button>
                </div>
              ))}
            </div>
            {!aConfirmar.aprueba_sin_orden && (
              <>
                <FileInput
                  title="Orden de compra"
                  accept="*"
                  multiple={false}
                  onChange={(archivo) => setAConfirmar((c) => ({ ...c, archivo }))}
                  onClear={() => setAConfirmar((c) => ({ ...c, archivo: null }))}
                />
                {ordenCompraDePresupuesto(aConfirmar.presupuesto) && (
                  <p className="nd-text-sm mb-0">
                    Orden cargada:{' '}
                    <a href={ordenCompraDePresupuesto(aConfirmar.presupuesto)} target="_blank" rel="noopener noreferrer">ver archivo</a>
                    {aConfirmar.archivo && ' (se reemplaza por la nueva)'}
                  </p>
                )}
              </>
            )}
          </Modal.Body>
        )}
        <Modal.Footer>
          <Button variant="secondary" disabled={confirmando} onClick={() => setAConfirmar(null)}>Cancelar</Button>
          <Button variant="primary" disabled={confirmando} onClick={confirmarPresupuesto}>
            {confirmando ? 'Confirmando…' : 'Confirmar'}
          </Button>
        </Modal.Footer>
      </Modal>

      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} />

    </div>
  );
};

export default AbmPresupuestos;