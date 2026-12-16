import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { Button, Form, Modal, ProgressBar } from 'react-bootstrap';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { obtenerClientes, obtenerDistribucionGeneracion, actualizarDistribucionGeneracion } from '@/api/apis';
import { obtenerNoticiasAbm } from '@/api/apisUsuarios';
import {
  obtenerPresupuestosPorCliente,
  obtenerGastos,
  crearGasto,
  actualizarGasto,
  eliminarGasto,
} from '@/api/presupuestosApi';
import SelectorConBuscador from '@/shared/components/form/SelectorConBuscador';
import SelectorFecha from '@/shared/components/form/SelectorFecha';
import InputNumerico from '@/shared/components/form/InputNumerico';
import FiltrosMobile from '@/shared/components/form/FiltrosMobile';
import useEsMobile from '@/shared/hooks/useEsMobile';
import { toastExito, toastError } from '@/shared/utils/toastify/toastify.jsx';
import { formatearMoneda } from '@/shared/utils/funcionesVarias';
import {
  CANALES,
  nombreCanal,
  opcionPresupuesto,
  presupuestadoPorCanal,
  montosDistribucionPorCanal,
  estaAprobado,
  textoEstado,
  claseBadgeEstado,
  dividirEnPartes,
  cantidadNotasPresupuesto,
  esPlan,
} from '@/shared/utils/presupuestoContrato';
import './GastosPresupuesto.css';

const hoyISO = () => new Date().toISOString().split('T')[0];

// Alta. Cada nota × plataforma se guarda como un gasto (fila) separado.
// - normal: el total presupuestado de cada plataforma se divide en N partes (N = notas del
//   presupuesto) y el usuario elige qué nota va en cada parte.
// - personalizado: una nota, con los montos de Distribución precargados y editables.
// vencimientos: fecha de vencimiento de distribución de cada nota elegida, por id de nota:
//   { valor, original, ultima, cargando }. Si ya la cargaron en editorial se precarga.
const altaVacia = (cantidadNotas = 1, modo = 'normal') => ({
  modo,
  notasNormal: Array(cantidadNotas).fill(null),
  vencimientos: {},
  nota: null,
  // La fecha del gasto no se usa en pantalla; la columna es obligatoria en la base y se
  // guarda sola con el día de carga.
  fecha: hoyISO(),
  descripcion: '',
  cargandoMontos: false,
  lineas: CANALES.reduce((acc, c) => ({ ...acc, [c.id]: { incluir: false, monto: '', yaCargado: false } }), {}),
});

const GastosPresupuesto = () => {
  const TOKEN = useSelector((state) => state.formulario.token);
  const usuario_id = useSelector((state) => state.formulario.usuario?.id);
  const idClienteGlobal = useSelector((state) => state.formulario.id_cliente);
  const esMobile = useEsMobile();
  // Desde el listado de presupuestos se llega con ?cliente=X&presupuesto=Y
  const [searchParams] = useSearchParams();
  const clienteDeUrl = searchParams.get('cliente');
  const presupuestoDeUrl = useRef(searchParams.get('presupuesto'));

  const [clientes, setClientes] = useState([]);
  const [cliente, setCliente] = useState(null);
  const [presupuestos, setPresupuestos] = useState([]);
  const [presupuesto, setPresupuesto] = useState(null);
  const [notas, setNotas] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargandoGastos, setCargandoGastos] = useState(false);

  const [alta, setAlta] = useState(null);             // modal de alta (por plataforma)
  const [gastoEnEdicion, setGastoEnEdicion] = useState(null); // modal de edición (un gasto)
  const [guardando, setGuardando] = useState(false);
  const [gastoAEliminar, setGastoAEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  const presupuestoAprobado = estaAprobado(presupuesto);

  // Clientes (y el de la cuenta global como inicial)
  useEffect(() => {
    obtenerClientes(TOKEN)
      .then((lista) => {
        const clientesLista = Array.isArray(lista) ? lista : [];
        setClientes(clientesLista);
        const inicial = clientesLista.find((c) => String(c.id) === String(clienteDeUrl || idClienteGlobal));
        if (inicial) setCliente(inicial);
      })
      .catch(() => toastError('No se pudieron cargar los clientes'));
  }, [TOKEN, idClienteGlobal, clienteDeUrl]);

  // Presupuestos y notas del cliente
  useEffect(() => {
    setPresupuesto(null);
    setPresupuestos([]);
    setNotas([]);
    if (!cliente) return;

    obtenerPresupuestosPorCliente(TOKEN, cliente.id)
      .then((lista) => {
        const opciones = lista.map(opcionPresupuesto);
        setPresupuestos(opciones);
        // Preselección desde la URL, una sola vez
        if (presupuestoDeUrl.current) {
          const elegido = opciones.find((p) => String(p.presupuesto_id) === String(presupuestoDeUrl.current));
          if (elegido) setPresupuesto(elegido);
          presupuestoDeUrl.current = null;
        }
      })
      .catch(() => toastError('No se pudieron cargar los presupuestos del cliente'));

    obtenerNoticiasAbm(TOKEN, {
      cliente: cliente.name,
      id_cliente: cliente.id,
      desde: '',
      hasta: '',
      titulo: '',
      limit: 300,
      offset: 0,
      full: '1',
    })
      .then((data) => {
        if (data?.status !== 'true') throw new Error(data?.message);
        // nota.id es el id_generacion: la clave de la nota en Distribución.
        // Solo las notas enviadas a distribuir (con_distribucion = 1) pueden tener gastos.
        setNotas((data.item || []).filter((nota) => nota.id && Number(nota.con_distribucion) === 1).map((nota) => ({
          id: String(nota.id),
          nombre: `#${nota.id} · ${nota.titulo || 'Sin título'}`,
          titulo: nota.titulo || '',
        })));
      })
      .catch(() => toastError('No se pudieron cargar las notas del cliente'));
  }, [TOKEN, cliente]);

  // Gastos del presupuesto
  useEffect(() => {
    setGastos([]);
    if (!presupuesto) return;
    setCargandoGastos(true);
    obtenerGastos(TOKEN, { presupuesto_id: presupuesto.presupuesto_id })
      .then((lista) => setGastos(Array.isArray(lista) ? lista : []))
      .catch(() => toastError('No se pudieron cargar los gastos'))
      .finally(() => setCargandoGastos(false));
  }, [TOKEN, presupuesto]);

  const resumenPorCanal = useMemo(() => {
    const presupuestado = presupuestadoPorCanal(presupuesto);
    return CANALES.map((canal) => {
      const gastado = gastos
        .filter((g) => g.canal === canal.id)
        .reduce((acc, g) => acc + Number(g.monto || 0), 0);
      return { ...canal, presupuestado: presupuestado[canal.id], gastado };
    }).filter((c) => c.presupuestado > 0 || c.gastado > 0);
  }, [presupuesto, gastos]);

  // Disponible por plataforma = presupuestado − ya gastado (puede quedar negativo si se excedió)
  const disponiblePorCanal = useMemo(() => {
    const presupuestado = presupuestadoPorCanal(presupuesto);
    return CANALES.reduce((acc, canal) => {
      const gastado = gastos
        .filter((g) => g.canal === canal.id)
        .reduce((suma, g) => suma + Number(g.monto || 0), 0);
      acc[canal.id] = presupuestado[canal.id] - gastado;
      return acc;
    }, {});
  }, [presupuesto, gastos]);

  const totales = useMemo(() => resumenPorCanal.reduce(
    (acc, c) => ({ presupuestado: acc.presupuestado + c.presupuestado, gastado: acc.gastado + c.gastado }),
    { presupuestado: 0, gastado: 0 }
  ), [resumenPorCanal]);

  const gastosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    const lista = [...gastos].sort((a, b) => Number(b.gasto_id || 0) - Number(a.gasto_id || 0));
    if (!texto) return lista;
    return lista.filter((g) =>
      String(g.nota_id).includes(texto)
      || (g.nota_titulo || '').toLowerCase().includes(texto)
      || (g.descripcion || '').toLowerCase().includes(texto)
    );
  }, [gastos, busqueda]);

  // ---- Vencimiento de distribución por nota ----
  const vencimientoDeFilas = (filas) => {
    const lista = Array.isArray(filas) ? filas : (filas ? [filas] : []);
    const fila = lista.find((f) => f?.fecha_vencimiento) || lista[0] || null;
    const valor = fila?.fecha_vencimiento ? String(fila.fecha_vencimiento).slice(0, 10) : '';
    return { valor, original: valor, ultima: fila?.ultima_actualizacion || null, cargando: false };
  };

  const ponerVencimiento = (idNota, datos) => setAlta((a) => (a
    ? { ...a, vencimientos: { ...a.vencimientos, [idNota]: { ...a.vencimientos[idNota], ...datos } } }
    : a));

  const cargarVencimiento = async (nota) => {
    ponerVencimiento(nota.id, { valor: '', original: '', ultima: null, cargando: true });
    const filas = await obtenerDistribucionGeneracion(TOKEN, nota.id).catch(() => null);
    ponerVencimiento(nota.id, vencimientoDeFilas(filas));
    return filas;
  };

  const esFechaValida = (fecha) => /^\d{4}-\d{2}-\d{2}$/.test(String(fecha || '')) && !String(fecha).startsWith('0000');

  // ---- Alta por plataforma ----
  const elegirNota = async (nota) => {
    setAlta((a) => ({ ...a, nota, cargandoMontos: true }));
    const filas = await cargarVencimiento(nota);
    if (!filas) toastError('No se pudieron traer los datos de distribución de la nota');
    const montos = montosDistribucionPorCanal(filas);
    setAlta((a) => {
      if (!a || a.nota?.id !== nota.id) return a; // cambió de nota mientras cargaba
      const lineas = CANALES.reduce((acc, c) => {
        const yaCargado = gastos.some((g) => String(g.nota_id) === nota.id && g.canal === c.id);
        acc[c.id] = { incluir: montos[c.id] > 0 && !yaCargado, monto: montos[c.id] ? String(montos[c.id]) : '', yaCargado };
        return acc;
      }, {});
      return { ...a, lineas, cargandoMontos: false };
    });
  };

  const actualizarLinea = (canal, cambios) =>
    setAlta((a) => ({ ...a, lineas: { ...a.lineas, [canal]: { ...a.lineas[canal], ...cambios } } }));

  const lineasAGuardar = alta
    ? CANALES.filter((c) => alta.lineas[c.id].incluir && Number(alta.lineas[c.id].monto) > 0)
    : [];

  // Modo normal: monto de cada parte por plataforma (solo plataformas con presupuesto)
  const cantidadNotas = cantidadNotasPresupuesto(presupuesto);
  const partesPorCanal = useMemo(() => {
    const presupuestado = presupuestadoPorCanal(presupuesto);
    return CANALES
      .filter((c) => presupuestado[c.id] > 0)
      .map((c) => ({ ...c, total: presupuestado[c.id], partes: dividirEnPartes(presupuestado[c.id], cantidadNotas) }));
  }, [presupuesto, cantidadNotas]);

  const elegirNotaNormal = (indice, nota) => {
    setAlta((a) => {
      const notasNormal = [...a.notasNormal];
      notasNormal[indice] = nota;
      return { ...a, notasNormal };
    });
    if (nota) cargarVencimiento(nota);
  };

  // Las notas se cargan de a una o de a varias: las que ya tienen gastos en este presupuesto
  // ocupan sus partes, y el modal ofrece solo las que faltan.
  const notasConGastos = useMemo(
    () => [...new Set(gastos.map((g) => String(g.nota_id)))],
    [gastos]
  );
  const partesUsadas = Math.min(notasConGastos.length, cantidadNotas);
  const partesRestantes = cantidadNotas - partesUsadas;

  const gastosAGuardar = () => {
    if (!alta) return [];
    const base = {
      presupuesto_id: Number(presupuesto?.presupuesto_id),
      fecha: alta.fecha,
      descripcion: alta.descripcion.trim(),
      usuario_id: Number(usuario_id),
    };
    if (alta.modo === 'normal') {
      // Cada lugar corresponde a la parte (partesUsadas + i): así el redondeo cae en la última.
      return alta.notasNormal.flatMap((nota, i) => (nota ? partesPorCanal
        .filter((c) => c.partes[partesUsadas + i] > 0)
        .map((c) => ({
          ...base, nota_id: nota.id, nota_titulo: nota.titulo, canal: c.id, monto: c.partes[partesUsadas + i],
        })) : []));
    }
    if (!alta.nota) return [];
    return lineasAGuardar.map((c) => ({
      ...base, nota_id: alta.nota.id, nota_titulo: alta.nota.titulo, canal: c.id, monto: Number(alta.lineas[c.id].monto),
    }));
  };
  const aGuardar = gastosAGuardar();

  // Notas elegidas en el modal y si a todas les falta / tienen vencimiento
  const notasElegidas = !alta ? [] : (alta.modo === 'normal' ? alta.notasNormal.filter(Boolean) : [alta.nota].filter(Boolean));
  const vencimientosCompletos = notasElegidas.every((n) => {
    const v = alta?.vencimientos[n.id];
    return v && !v.cargando && esFechaValida(v.valor);
  });

  // Guarda en Distribución el vencimiento de las notas donde se cargó o cambió.
  // Se manda la misma ultima_actualizacion para que el trigger no la pise (ni cancele una diferida).
  const guardarVencimientos = async () => {
    const cambiadas = notasElegidas.filter((n) => alta.vencimientos[n.id].valor !== alta.vencimientos[n.id].original);
    const resultados = await Promise.allSettled(cambiadas.map((n) => {
      const v = alta.vencimientos[n.id];
      return actualizarDistribucionGeneracion(TOKEN, n.id, {
        fecha_vencimiento: v.valor,
        ...(v.ultima ? { ultima_actualizacion: v.ultima } : {}),
      });
    }));
    const fallidas = cambiadas.filter((_, i) => resultados[i].status === 'rejected');
    if (fallidas.length) {
      toastError(`No se pudo guardar el vencimiento de distribución de: ${fallidas.map((n) => `#${n.id}`).join(', ')}`);
    } else if (cambiadas.length) {
      toastExito(cambiadas.length === 1 ? 'Vencimiento de distribución guardado' : `${cambiadas.length} vencimientos guardados`);
    }
  };

  // Lo que se gasta en una nota es lo que ve la pantalla Distribución: por cada nota y
  // plataforma tocada se guarda en distribucion-generaciones la suma de sus gastos.
  // Se manda la misma ultima_actualizacion para que el trigger no la pise (ni cancele una diferida).
  const sincronizarDistribucion = async (tocados, listaGastos) => {
    const canalesPorNota = tocados.reduce((acc, { nota_id, canal }) => {
      const clave = String(nota_id);
      acc[clave] = acc[clave] || new Set();
      acc[clave].add(canal);
      return acc;
    }, {});
    const notas = Object.keys(canalesPorNota);
    const resultados = await Promise.allSettled(notas.map(async (notaId) => {
      const filas = await obtenerDistribucionGeneracion(TOKEN, notaId);
      if (!filas) throw new Error('La nota no tiene distribución');
      const { ultima } = vencimientoDeFilas(filas);
      const montos = [...canalesPorNota[notaId]].reduce((acc, canalId) => {
        const canal = CANALES.find((c) => c.id === canalId);
        if (!canal) return acc;
        const suma = listaGastos
          .filter((g) => String(g.nota_id) === notaId && g.canal === canalId)
          .reduce((total, g) => total + Number(g.monto || 0), 0);
        acc[canal.campoDistribucion] = Math.round(suma * 100) / 100;
        return acc;
      }, {});
      return actualizarDistribucionGeneracion(TOKEN, notaId, {
        ...montos,
        ...(ultima ? { ultima_actualizacion: ultima } : {}),
      });
    }));
    const fallidas = notas.filter((_, i) => resultados[i].status === 'rejected');
    if (fallidas.length) {
      toastError(`El gasto se guardó, pero no se pudo actualizar el monto en Distribución de: ${fallidas.map((id) => `#${id}`).join(', ')}`);
    }
  };

  const guardarAlta = async () => {
    setGuardando(true);
    await guardarVencimientos();
    const resultados = await Promise.allSettled(aGuardar.map((payload) =>
      crearGasto(TOKEN, payload).then((creado) => ({ ...payload, ...creado }))
    ));
    const creados = resultados.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    const fallidos = resultados.length - creados.length;
    setGastos((prev) => [...prev, ...creados]);
    if (creados.length) toastExito(creados.length === 1 ? 'Gasto cargado' : `${creados.length} gastos cargados`);
    // Se cierra igual: reintentar duplicaría los que sí se guardaron.
    if (fallidos) toastError(`No se pudieron guardar ${fallidos} gasto(s). Revisá el listado y cargalos a mano.`);
    if (creados.length) await sincronizarDistribucion(creados, [...gastos, ...creados]);
    setAlta(null);
    setGuardando(false);
  };

  // ---- Edición de un gasto ----
  const guardarEdicion = async () => {
    const g = gastoEnEdicion;
    const payload = { monto: Number(g.monto) || 0, descripcion: (g.descripcion || '').trim() };
    setGuardando(true);
    try {
      const actualizado = await actualizarGasto(TOKEN, g.gasto_id, payload);
      const lista = gastos.map((x) => (x.gasto_id === g.gasto_id ? { ...x, ...payload, ...actualizado } : x));
      setGastos(lista);
      toastExito('Gasto actualizado');
      await sincronizarDistribucion([g], lista);
      setGastoEnEdicion(null);
    } catch {
      toastError('No se pudo actualizar el gasto');
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = async () => {
    setEliminando(true);
    try {
      await eliminarGasto(TOKEN, gastoAEliminar.gasto_id);
      const lista = gastos.filter((g) => g.gasto_id !== gastoAEliminar.gasto_id);
      setGastos(lista);
      toastExito('Gasto eliminado');
      await sincronizarDistribucion([gastoAEliminar], lista);
      setGastoAEliminar(null);
    } catch {
      toastError('No se pudo eliminar el gasto');
    } finally {
      setEliminando(false);
    }
  };

  // ---- Controles (se arman una vez y se usan en desktop y mobile) ----
  const campoCliente = (
    <SelectorConBuscador
      title="Cliente"
      options={clientes}
      selectedOption={cliente}
      onSelect={setCliente}
      onClear={() => setCliente(null)}
      sinMargen={!esMobile}
    />
  );
  const campoPresupuesto = (
    <SelectorConBuscador
      title="Presupuesto"
      options={presupuestos}
      selectedOption={presupuesto}
      onSelect={setPresupuesto}
      onClear={() => setPresupuesto(null)}
      sinMargen={!esMobile}
    />
  );
  const buscador = (
    <div className="nd-search">
      <i className="bi bi-search nd-search__icon" aria-hidden="true" />
      <input
        className="nd-input"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar por nota o descripción…"
      />
    </div>
  );
  const botonNuevo = (
    <Button variant="primary" disabled={!presupuesto || !presupuestoAprobado} onClick={() => setAlta(altaVacia(partesRestantes, partesRestantes > 0 ? 'normal' : 'personalizado'))}>
      <i className="bi bi-plus-lg" aria-hidden="true" /> {esMobile ? 'Gasto' : 'Nuevo gasto'}
    </Button>
  );
  const chips = [
    cliente && { clave: 'cliente', texto: cliente.name, limpiar: () => setCliente(null) },
    presupuesto && { clave: 'presupuesto', texto: presupuesto.nombre, limpiar: () => setPresupuesto(null) },
  ].filter(Boolean);

  const campoVencimiento = (nota) => {
    const v = alta?.vencimientos[nota.id];
    if (!v || v.cargando) {
      return <p className="nd-text-secondary nd-text-sm mb-2">Buscando el vencimiento de distribución…</p>;
    }
    return (
      <div className="nd-gastos-modal__vencimiento">
        <SelectorFecha
          bloque
          label="Vencimiento distribución *"
          valor={v.valor}
          onChange={(valor) => ponerVencimiento(nota.id, { valor })}
        />
        <p className={`nd-text-sm mb-2 ${v.original ? 'nd-text-secondary' : 'nd-text-danger'}`}>
          {v.original
            ? (v.valor === v.original ? 'Precargado desde editorial.' : 'Se va a actualizar en Distribución al guardar.')
            : 'La nota no tiene vencimiento de distribución: cargalo.'}
        </p>
      </div>
    );
  };

  const formatearAccion = (g) => `${formatearMoneda(g?.monto)} en ${nombreCanal(g?.canal)} de la nota #${g?.nota_id}`;

  return (
    <div id="pantalla-gastos" className="content flex-grow-1">
      <header className="nd-page-header">
        <div>
          <h1 className="nd-page-header__title">Gastos de presupuestos</h1>
          <p className="nd-page-header__subtitle">Gastos de marketing por nota y plataforma, imputados al presupuesto del cliente</p>
        </div>
      </header>

      {esMobile ? (
        <FiltrosMobile buscador={buscador} acciones={botonNuevo} chips={chips}>
          {campoCliente}
          {campoPresupuesto}
        </FiltrosMobile>
      ) : (
        <div className="nd-toolbar">
          <div className="gastos__filtro">{campoCliente}</div>
          <div className="gastos__filtro">{campoPresupuesto}</div>
          <div className="nd-toolbar__end gastos__acciones">
            {buscador}
            {botonNuevo}
          </div>
        </div>
      )}

      {!presupuesto ? (
        <div className="nd-empty">
          <i className="bi bi-wallet2 nd-empty__icon" aria-hidden="true" />
          <div className="nd-empty__title">
            {cliente ? 'Elegí un presupuesto para ver y cargar sus gastos' : 'Elegí un cliente y uno de sus presupuestos'}
          </div>
        </div>
      ) : (
        <>
          <div className="gastos__estado">
            <span className={claseBadgeEstado(presupuesto)}>{textoEstado(presupuesto)}</span>
            {esPlan(presupuesto) && <span className="badge bg-light text-dark border">Plan</span>}
            {esPlan(presupuesto) && presupuestoAprobado && (
              <span className="nd-text-secondary">
                Los gastos se generan solos cada vez que se envía a distribuir una nota del cliente.
              </span>
            )}
            {!presupuestoAprobado && (
              <span className="nd-text-secondary">
                No se pueden cargar gastos hasta que el presupuesto se asigne a un contrato.
              </span>
            )}
          </div>

          <div className="nd-stats gastos__stats">
            <div className="nd-stat">
              <span className="nd-stat__icon"><i className="bi bi-wallet2" /></span>
              <div>
                <div className="nd-stat__label">Presupuestado</div>
                <div className="nd-stat__value">{formatearMoneda(totales.presupuestado)}</div>
              </div>
            </div>
            <div className="nd-stat">
              <span className="nd-stat__icon"><i className="bi bi-cash-stack" /></span>
              <div>
                <div className="nd-stat__label">Gastado</div>
                <div className="nd-stat__value">{formatearMoneda(totales.gastado)}</div>
              </div>
            </div>
            <div className="nd-stat">
              <span className="nd-stat__icon"><i className="bi bi-piggy-bank" /></span>
              <div>
                <div className="nd-stat__label">Disponible</div>
                <div className={`nd-stat__value ${totales.gastado > totales.presupuestado ? 'nd-text-danger' : ''}`}>
                  {formatearMoneda(totales.presupuestado - totales.gastado)}
                </div>
              </div>
            </div>
          </div>

          {resumenPorCanal.length > 0 && (
            <div className="gastos__canales">
              {resumenPorCanal.map((c) => {
                const excedido = c.gastado > c.presupuestado;
                const porcentaje = c.presupuestado > 0 ? Math.min(100, (c.gastado / c.presupuestado) * 100) : 100;
                return (
                  <div key={c.id} className="nd-card nd-card--compact gastos__canal">
                    <div className="nd-card__header">
                      <h3 className="nd-card__title">{c.nombre}</h3>
                      {excedido && <span className="nd-badge nd-badge--danger">Excedido</span>}
                    </div>
                    <ProgressBar now={porcentaje} variant={excedido ? 'danger' : 'primary'} className="my-2" />
                    <p className="nd-card__meta">
                      {formatearMoneda(c.gastado)} de {formatearMoneda(c.presupuestado)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <h2 className="nd-section-title">Gastos</h2>
          {cargandoGastos ? (
            <div className="d-flex justify-content-center p-4">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Cargando...</span>
              </div>
            </div>
          ) : gastosFiltrados.length === 0 ? (
            <div className="nd-empty">
              <i className="bi bi-receipt nd-empty__icon" aria-hidden="true" />
              <div className="nd-empty__title">
                {gastos.length ? 'No hay gastos que coincidan con la búsqueda' : 'Este presupuesto todavía no tiene gastos'}
              </div>
            </div>
          ) : (
            <ul className="gastos__lista">
              {gastosFiltrados.map((g) => (
                <li key={g.gasto_id} className="nd-card nd-card--compact nd-hover-elevate gastos__item">
                  <div className="gastos__nota">
                    <div className="nd-card__title">{g.nota_titulo || `Nota #${g.nota_id}`}</div>
                    <div className="nd-card__meta">
                      Nota #{g.nota_id}
                      {g.descripcion ? ` · ${g.descripcion}` : ''}
                    </div>
                  </div>
                  <span className="nd-badge nd-badge--info">{nombreCanal(g.canal)}</span>
                  <div className="gastos__monto">{formatearMoneda(g.monto)}</div>
                  <div className="gastos__botones">
                    <button
                      type="button"
                      className="nd-icon-btn nd-icon-btn--primary"
                      aria-label="Editar gasto"
                      onClick={() => setGastoEnEdicion({ ...g, monto: String(g.monto ?? '') })}
                    >
                      <i className="bi bi-pencil" />
                    </button>
                    <button
                      type="button"
                      className="nd-icon-btn nd-icon-btn--danger"
                      aria-label="Eliminar gasto"
                      onClick={() => setGastoAEliminar(g)}
                    >
                      <i className="bi bi-trash" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* Alta: una nota, un gasto por plataforma */}
      <Modal show={Boolean(alta)} onHide={() => setAlta(null)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Nuevo gasto</Modal.Title>
        </Modal.Header>
        {alta && (
          <Modal.Body className="nd-gastos-modal">
            <div className="nd-tabs mb-3" role="tablist">
              {[['normal', 'Normal'], ['personalizado', 'Personalizado']].map(([modo, texto]) => (
                <button
                  key={modo}
                  type="button"
                  role="tab"
                  aria-selected={alta.modo === modo}
                  className={`nd-tabs__item ${alta.modo === modo ? 'nd-tabs__item--active' : ''}`}
                  onClick={() => setAlta((a) => ({ ...a, modo }))}
                >
                  {texto}
                </button>
              ))}
            </div>

            {notas.length === 0 && (
              <p className="nd-text-danger">
                El cliente no tiene notas enviadas a distribución. Solo se pueden cargar gastos de notas distribuidas.
              </p>
            )}

            {alta.modo === 'normal' ? (
              <>
                <p className="nd-text-secondary">
                  El total presupuestado de cada plataforma se divide en {cantidadNotas}{' '}
                  {cantidadNotas === 1 ? 'nota' : 'notas'} (cantidad de notas del presupuesto).
                  {partesUsadas > 0 && ` Ya hay gastos en ${partesUsadas} de ${cantidadNotas}.`}
                  {partesRestantes > 0 && ' Podés cargar una sola nota y completar el resto después.'}
                </p>
                {partesPorCanal.length === 0 ? (
                  <p className="nd-text-danger">El presupuesto no tiene montos por plataforma.</p>
                ) : (
                  <ul className="nd-gastos-modal__resumen">
                    {partesPorCanal.map((c) => (
                      <li key={c.id}>
                        <span className="nd-fw-semibold">{c.nombre}</span>
                        <span className="nd-text-secondary">
                          {formatearMoneda(c.total)} → {formatearMoneda(c.partes[0])} por nota
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {partesRestantes === 0 ? (
                  <p className="nd-text-secondary">
                    Ya se cargaron gastos para las {cantidadNotas} notas del presupuesto. Para sumar otro gasto usá
                    {' '}<strong>Personalizado</strong>.
                  </p>
                ) : alta.notasNormal.map((nota, i) => {
                  const elegidasEnOtros = alta.notasNormal.filter((n, j) => n && j !== i).map((n) => n.id);
                  return (
                    <div key={i} className="nd-gastos-modal__nota-normal">
                      <SelectorConBuscador
                        title={`Nota ${partesUsadas + i + 1} de ${cantidadNotas}`}
                        options={notas.filter((n) => !elegidasEnOtros.includes(n.id) && !notasConGastos.includes(n.id))}
                        selectedOption={nota}
                        onSelect={(n) => elegirNotaNormal(i, n)}
                        onClear={() => elegirNotaNormal(i, null)}
                      />
                      {nota && campoVencimiento(nota)}
                    </div>
                  );
                })}
              </>
            ) : (
              <>
            <SelectorConBuscador
              title="Nota *"
              options={notas}
              selectedOption={alta.nota}
              onSelect={elegirNota}
              onClear={() => setAlta((a) => ({ ...altaVacia(cantidadNotas, 'personalizado'), descripcion: a.descripcion }))}
            />

            {alta.nota && campoVencimiento(alta.nota)}

            {alta.nota && (
              <>
                <div className="form-label mt-2">Montos por plataforma (de Distribución)</div>
                <p className="nd-text-secondary nd-text-sm mb-2">
                  Disponible total del presupuesto:{' '}
                  <strong>{formatearMoneda(Object.values(disponiblePorCanal).reduce((a, b) => a + b, 0))}</strong>
                </p>
                {alta.cargandoMontos ? (
                  <div className="d-flex justify-content-center p-3">
                    <div className="spinner-border spinner-border-sm text-primary" role="status">
                      <span className="visually-hidden">Cargando...</span>
                    </div>
                  </div>
                ) : (
                  <ul className="nd-gastos-modal__plataformas">
                    {CANALES.map((c) => {
                      const linea = alta.lineas[c.id];
                      const disponible = disponiblePorCanal[c.id];
                      const excedente = linea.incluir ? Number(linea.monto || 0) - disponible : 0;
                      return (
                        <li key={c.id} className="nd-gastos-modal__plataforma">
                          <Form.Check
                            id={`gasto-canal-${c.id}`}
                            label={c.nombre}
                            checked={linea.incluir}
                            onChange={(e) => actualizarLinea(c.id, { incluir: e.target.checked })}
                          />
                          <div className="nd-gastos-modal__monto">
                            <InputNumerico
                              selectedValue={linea.monto}
                              isMoney={true}
                              isPercentual={false}
                              max={999999999999}
                              onSelect={(valor) => actualizarLinea(c.id, { monto: valor })}
                              onClear={() => actualizarLinea(c.id, { monto: '' })}
                            />
                          </div>
                          {linea.yaCargado && (
                            <span className="nd-badge nd-badge--warning">Ya cargado</span>
                          )}
                          <div className="nd-gastos-modal__disponible">
                            <span className={disponible > 0 ? 'nd-text-secondary' : 'nd-text-danger'}>
                              Disponible: {formatearMoneda(disponible)}
                            </span>
                            {excedente > 0 && (
                              <span className="nd-text-danger"> · Supera lo disponible en {formatearMoneda(excedente)}</span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
              </>
            )}

            <Form.Group>
              <Form.Label>Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={alta.descripcion}
                onChange={(e) => setAlta((a) => ({ ...a, descripcion: e.target.value }))}
              />
            </Form.Group>
          </Modal.Body>
        )}
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setAlta(null)}>Cancelar</Button>
          <Button
            variant="primary"
            disabled={alta?.cargandoMontos || aGuardar.length === 0 || !vencimientosCompletos || guardando}
            onClick={guardarAlta}
          >
            {guardando ? 'Guardando…' : `Guardar${aGuardar.length > 1 ? ` ${aGuardar.length} gastos` : ''}`}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Edición de un gasto (nota y plataforma fijas) */}
      <Modal show={Boolean(gastoEnEdicion)} onHide={() => setGastoEnEdicion(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Editar gasto</Modal.Title>
        </Modal.Header>
        {gastoEnEdicion && (
          <Modal.Body>
            <p className="nd-text-secondary">
              {gastoEnEdicion.nota_titulo || `Nota #${gastoEnEdicion.nota_id}`} · {nombreCanal(gastoEnEdicion.canal)}
            </p>
            <InputNumerico
              title="Monto ($) *"
              selectedValue={gastoEnEdicion.monto}
              isMoney={true}
              isPercentual={false}
              max={999999999999}
              onSelect={(valor) => setGastoEnEdicion((g) => ({ ...g, monto: valor }))}
              onClear={() => setGastoEnEdicion((g) => ({ ...g, monto: '' }))}
            />
            <Form.Group>
              <Form.Label>Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={gastoEnEdicion.descripcion || ''}
                onChange={(e) => setGastoEnEdicion((g) => ({ ...g, descripcion: e.target.value }))}
              />
            </Form.Group>
          </Modal.Body>
        )}
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setGastoEnEdicion(null)}>Cancelar</Button>
          <Button
            variant="primary"
            disabled={!(Number(gastoEnEdicion?.monto) > 0) || guardando}
            onClick={guardarEdicion}
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Confirmar baja */}
      <Modal show={Boolean(gastoAEliminar)} onHide={() => setGastoAEliminar(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Eliminar gasto</Modal.Title>
        </Modal.Header>
        <Modal.Body>¿Eliminar el gasto de {formatearAccion(gastoAEliminar)}?</Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setGastoAEliminar(null)}>Cancelar</Button>
          <Button variant="danger" disabled={eliminando} onClick={confirmarEliminar}>
            {eliminando ? 'Eliminando…' : 'Eliminar'}
          </Button>
        </Modal.Footer>
      </Modal>

      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};

export default GastosPresupuesto;
