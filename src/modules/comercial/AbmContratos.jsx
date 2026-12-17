import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import ModalMensaje from '@/shared/components/modales/ModalMensaje';
import { obtenerContratos, obtenerComisionistas, obtenerUsuarios } from '@/api/apisUsuarios';
import { obtenerClientes } from '@/api/apis';
import './AbmContratos.css';
import SelectorConBuscador from '@/shared/components/form/SelectorConBuscador';
import SelectorFecha from '@/shared/components/form/SelectorFecha';
import InputNumerico from '@/shared/components/form/InputNumerico';
import Checkbox from '@/modules/notas/editor/checkbox';
import FileInput from '@/shared/components/form/FileInput';
import ModalComentariosContrato from './ModalComentariosContrato';
import ModalArchivosContrato from './ModalArchivosContrato';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { descargarExcel } from '@/shared/utils/creacionCSV';
import { obtenerPresupuestosPorCliente, obtenerPresupuestosPorUser, cambiarEstadoPresupuesto, obtenerGastos } from '@/api/presupuestosApi';
import { formatearFecha } from '@/shared/utils/funcionesVarias';
import { toastExito, toastError } from '@/shared/utils/toastify/toastify.jsx';
import {
  camposContratoDesdePresupuesto,
  comisionistasDePresupuesto,
  opcionPresupuesto,
  estaAprobado,
  estaConfirmado,
  precioVentaPresupuesto,
  presupuestadoPorCanal,
  ESTADO_APROBADO,
  ESTADO_CONFIRMADO,
} from '@/shared/utils/presupuestoContrato';

const Modalidades = [
  {'id': "1", 'nombre': "Facturación mensual", 'unica_factura': "NO", 'bonificado': "NO", 'abierto': "NO"},
  {'id': "2", 'nombre': "Unica factura", 'unica_factura': "SI", 'bonificado': "NO", 'abierto': "NO"},
  {'id': "3", 'nombre': "Bonificado", 'unica_factura': "NO", 'bonificado': "SI", 'abierto': "NO"},
  {'id': "4", 'nombre': "Facturacion abierta", 'unica_factura': "NO", 'bonificado': "NO", 'abierto': "SI"},
];

const Emisor = [
  {'id': "1", 'nombre': "ADLATAM SA"},
  {'id': "2", 'nombre': "GUIAD SA"},
];

const CAMPOS_COMISIONISTA = ["comisionista1", "comisionista2", "comisionista3"];
const CAMPOS_COMISION = ["comision", "comision2", "comision3"];
const CAMPOS_PORCENTAJE = ["porcentaje_comision", "porcentaje_comision2", "porcentaje_comision3"];
const MAX_COMISIONISTAS = 3;

export const formatearARS = (valor) => {
  return Number(valor || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

export const primerMesDelAnio = () => {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  return `${anio}-01`;
};

export const ultimoMesDelAnio = () => {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  return `${anio}-12`;
};

const escaparRegExp = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const comisionistaCoincideConTexto = (comisionista, texto) => {
  const apellido = comisionista?.apellido?.trim();
  if (!texto || !apellido) return false;
  const patron = new RegExp(`\\b${escaparRegExp(apellido)}\\b`, 'i');
  return patron.test(texto);
};


const contratoVacio = {
  id: "0",
  id_cliente: "",
  id_usuario: '',
  id_pais: '1',
  id_provincia: '1',
  id_municipio: '1',

  nombre: "",
  empresa: "GUIAD SA",
  razon_social: "",
  tipo: "",
  cuit: "",

  fecha_inicio: '',
  fecha_fin: '',
  duracion: "1",

  estado: "Activa",
  activo: "1",
  abierto: "NO",
  en_pausa: "No",
  avance: "Aprobado",

  monto: "0",
  monto_formato: "0,00",
  monto_mensual: "0,00",
  margen: "0",

  notas_x_mes: "0",
  alcance_x_nota: "0",

  porcentaje_comision: "0",
  porcentaje_comision2: "0",
  comision: "0",
  comision2: "0",

  comisionista1: "",
  comisionista2: "",
  comisionista3: "",
  com1: "",
  com2: "",
  com3: "",
  comision3: "0",
  porcentaje_comision3: "0",

  id_vendedor: "",

  con_meta: "0",
  con_search: "0",
  con_dv360: "0",
  con_youtube: "0",
  con_x: "0",
  con_orden: "SI",

  orden_compra: "",

  bonificado: "NO",
  requiere_pago: "NO",
  unica_factura: "NO",
  lleva_certificacion: "NO",

  facturado: "1",
  facturas: "0",
  facturas_con_numero: "0",
  tiene_facturas: "0",
  tiene_facturas_con_numero: "0",
  donde: "",
  comentarios: "",
  id_plan: "",
  id_presupuesto: "",
  ignore: '1',
  margenTercero: "0",
};



const AbmContratos
 = () => {
    const [clientes, setClientes] = useState([]);
    const [contratos, setContratos] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [mensajeModalExito, setMensajeModalExito] = useState("Los cambios se realizaron correctamente.");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [contratoSeleccionado, setContratoSeleccionado] = useState(null);
    const [formData, setFormData] = useState({});
    const itemsPerPage = 10;  
    const TOKEN = useSelector((state) => state.formulario.token);
    const idClienteLogueado = useSelector((state) => state.formulario.usuario.id_cliente);
    const [fechaDesde, setFechaDesde] = useState(primerMesDelAnio());
    const [fechaHasta, setFechaHasta] = useState(ultimoMesDelAnio());
    const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
    const [ModalidadSeleccionada, setModalidadSeleccionada] = useState(null);
    const [EmisorSeleccionado, setEmisorSeleccionado] = useState(null);
    const [comisionistas, setComisionistas] = useState([]);
    const [usuarios, setUsuarios] = useState([]); // opciones de vendedor (id_vendedor = usuarios.id)
    const [comisionistasSeleccionados, setComisionistasSeleccionados] = useState([]);
    const [vendedorSeleccionado, setVendedorSeleccionado] = useState(null);
    const id_usuario = useSelector((state) => state.formulario.usuario.id);
    const [contratoComentarios, setContratoComentarios] = useState(null);
    const [contratoArchivos, setContratoArchivos] = useState(null);
    const [loading, setLoading] = useState(true);
    const [presupuestosCliente, setPresupuestosCliente] = useState([]);
    // Solapas: contratos creados / contratos a aprobar (presupuestos confirmados sin contrato)
    const [solapa, setSolapa] = useState('creados');
    const [presupuestosAAprobar, setPresupuestosAAprobar] = useState([]);
    const [cargandoAAprobar, setCargandoAAprobar] = useState(true);
    const [cargandoPresupuestos, setCargandoPresupuestos] = useState(false);

    const permisoAlta = useSelector((state) => state.formulario.paginasDelUsuario?.some(permiso => permiso.nombre === "Contratos: Alta") || false);
    const permisoEdicion = useSelector((state) => state.formulario.paginasDelUsuario?.some(permiso => permiso.nombre === "Contratos: Edicion") || false);

    useEffect(() => {
  console.log('contrato seleccionado:', formData);
}, [formData, contratoSeleccionado]);
    // Asignar un presupuesto (confirmado) a un contrato lo aprueba; quitarlo lo vuelve a
    // confirmado, salvo que ya tenga gastos cargados.
    const sincronizarEstadoPresupuestos = async (anterior, nuevo) => {
      const idAnterior = Number(anterior) > 0 ? String(anterior) : '';
      const idNuevo = Number(nuevo) > 0 ? String(nuevo) : '';
      if (idAnterior === idNuevo) return;

      const actualizarLocal = (id, estado) => setPresupuestosCliente((prev) => prev.map((p) => (
        String(p.presupuesto_id) === id ? opcionPresupuesto({ ...p, estado }) : p
      )));

      if (idNuevo) {
        try {
          await cambiarEstadoPresupuesto(TOKEN, idNuevo, ESTADO_APROBADO);
          actualizarLocal(idNuevo, ESTADO_APROBADO);
          toastExito(`Presupuesto #${idNuevo} aprobado`);
        } catch {
          toastError(`No se pudo aprobar el presupuesto #${idNuevo}`);
        }
      }

      if (idAnterior) {
        try {
          const gastos = await obtenerGastos(TOKEN, { presupuesto_id: idAnterior });
          if (Array.isArray(gastos) && gastos.length > 0) return;
          await cambiarEstadoPresupuesto(TOKEN, idAnterior, ESTADO_CONFIRMADO);
          actualizarLocal(idAnterior, ESTADO_CONFIRMADO);
          toastExito(`Presupuesto #${idAnterior} volvió a Confirmado`);
        } catch {
          toastError(`No se pudo devolver a Confirmado el presupuesto #${idAnterior}`);
        }
      }
    };

    const eliminarContrato = (id, idPresupuesto) => {
      setMensajeModalExito('Eliminando el contrato...');
      setShowModal(true); // mostrar modal
      axios
        .post(
          "https://panel.serviciosd.com/app_contrato_eliminar",
          {
            token: TOKEN,
            id: id,
          },
          {
            headers: { "Content-Type": "multipart/form-data" },
          }
        )
          .then((res) => {
            if (res.data?.message) {
              setMensajeModalExito(res.data.message);
              setShowModal(true);
              return;
            }
            setMensajeModalExito('El contrato se elimino correctamente');
            setShowModal(true); // mostrar modal
            sincronizarEstadoPresupuestos(idPresupuesto, '').then(cargarPresupuestosAAprobar);
            cargarDatos();
          })
        .catch((err) => {
          console.log("Error al eliminar contrato:", err);
          setMensajeModalExito('Ocurrió un error al eliminar el contrato. Intentá nuevamente.');
          setShowModal(true);
        });
    };

    const seleccionarComisionista = (option) => {
      setComisionistasSeleccionados(prev => {
        if (prev.length >= MAX_COMISIONISTAS) return prev;
        if (prev.some(c => c.id === option.id)) return prev;

        const nuevo = [...prev, option];
        const idx = nuevo.length - 1;

        setFormData(fd => ({
          ...fd,
          [CAMPOS_COMISIONISTA[idx]]: option.id,
          [CAMPOS_COMISION[idx]]: fd[CAMPOS_COMISION[idx]] || '0',
        }));

        return nuevo;
      });
    };
    const eliminarComisionista = (id) => {
    setComisionistasSeleccionados(prev => {
    const nuevos = prev.filter(c => c.id !== id);

    setFormData(fd => {
      const actualizado = { ...fd };
      CAMPOS_COMISIONISTA.forEach((campo, i) => {
        actualizado[campo] = nuevos[i]?.id || '';
        if (!nuevos[i]) {
          actualizado[CAMPOS_COMISION[i]] = '0';
          actualizado[CAMPOS_PORCENTAJE[i]] = '0';
        }
      });
      return actualizado;
    });

    return nuevos;
  });
};

 ///
    const actualizarPorcentajeComisionista = (campo, value) => {
  setFormData(prev => ({
    ...prev,
    [campo]: value
  }));
}; 

  const cargarDatos = useCallback(async () => {
    setLoading(true);

    try {
      const [
        clientesData,
        contratosData,
        comisionistasData,
        usuariosData
      ] = await Promise.all([
        obtenerClientes(TOKEN),
        obtenerContratos(TOKEN),
        obtenerComisionistas(TOKEN),
        obtenerUsuarios(TOKEN).catch(() => null)
      ]);

      const listaClientes = Array.isArray(clientesData) ? clientesData : [];
      const listaContratos = Array.isArray(contratosData) ? contratosData : [];
      const clienteLogueado = listaClientes.find((c) => c.id === idClienteLogueado);
      const logueadoEsFranquicia = clienteLogueado?.tipo === 'FRANQUICIA';

      let clientesVisibles = listaClientes;
      let contratosVisibles = listaContratos;

      if (logueadoEsFranquicia) {
        let cuentasCreadas = [];
        try {
          const datos = clienteLogueado.datosFranquicia ? JSON.parse(clienteLogueado.datosFranquicia) : null;
          cuentasCreadas = Array.isArray(datos?.cuentas_creadas) ? datos.cuentas_creadas : [];
        } catch {
          cuentasCreadas = [];
        }
        const idsPermitidos = [clienteLogueado.id, ...cuentasCreadas.map((cuenta) => cuenta.id)];
        clientesVisibles = listaClientes.filter((c) => idsPermitidos.some((id) => id == c.id));
        contratosVisibles = listaContratos.filter((c) => idsPermitidos.some((id) => id == c.id_cliente));
      }

      setClientes(clientesVisibles);
      setContratos(contratosVisibles);
      setComisionistas(comisionistasData);
      if (!Array.isArray(usuariosData) || usuariosData.length === 0) {
        toastError('No se pudo cargar la lista de usuarios para elegir el vendedor');
      }
      setUsuarios(Array.isArray(usuariosData) ? usuariosData : []);

    } catch (error) {
      console.log("Error cargando datos:", error);
    } finally {
      setLoading(false);
    }
  }, [TOKEN, idClienteLogueado]);

  // Presupuestos confirmados (el cliente dio el OK) que todavía no tienen contrato.
  const cargarPresupuestosAAprobar = useCallback(async () => {
    setCargandoAAprobar(true);
    try {
      const todos = await obtenerPresupuestosPorUser(TOKEN, null);
      setPresupuestosAAprobar((Array.isArray(todos) ? todos : []).filter(estaConfirmado));
    } catch {
      toastError('No se pudieron cargar los contratos a aprobar');
    } finally {
      setCargandoAAprobar(false);
    }
  }, [TOKEN]);

  useEffect(() => {
    cargarDatos();
    cargarPresupuestosAAprobar();
  }, [cargarDatos, cargarPresupuestosAAprobar]);

  // Presupuestos (de la calculadora) del cliente del contrato, para asociarle uno.
  useEffect(() => {
    if (!formData.id_cliente) {
      setPresupuestosCliente([]);
      return;
    }
    let cancelado = false;
    setCargandoPresupuestos(true);
    obtenerPresupuestosPorCliente(TOKEN, formData.id_cliente)
      .then((lista) => { if (!cancelado) setPresupuestosCliente(lista.map(opcionPresupuesto)); })
      .catch(() => {
        if (cancelado) return;
        setPresupuestosCliente([]);
        toastError('No se pudieron cargar los presupuestos del cliente');
      })
      .finally(() => { if (!cancelado) setCargandoPresupuestos(false); });
    return () => { cancelado = true; };
  }, [TOKEN, formData.id_cliente]);

  // Se pueden elegir los presupuestos confirmados (el cliente dio el OK) y el que ya tiene
  // este contrato. Los en revisión todavía no; los aprobados pertenecen a otro contrato.
  const presupuestosElegibles = presupuestosCliente.filter((p) => (
    estaConfirmado(p)
    || String(p.presupuesto_id) === String(formData.id_presupuesto)
    || (formData.id != '0' && String(p.presupuesto_id) === String(contratoSeleccionado?.id_presupuesto))
  ));

  const presupuestoSeleccionado = presupuestosCliente.find(
    (p) => String(p.presupuesto_id) === String(formData.id_presupuesto)
  ) || null;

  // Si el cliente logueado es una FRANQUICIA, sus contratos siempre son consigo misma
  const clienteLogueado = useMemo(() => (
    clientes.find((c) => c.id === idClienteLogueado)
  ), [clientes, idClienteLogueado]);
  const esFranquicia = clienteLogueado?.tipo === 'FRANQUICIA';


  // Filtrar por búsqueda
  const contratosFiltrados = useMemo(() => {
  if (!fechaDesde || !fechaHasta) return contratos;

  const desde = new Date(fechaDesde);
  const hasta = new Date(fechaHasta);

  return contratos.filter((item) => {
    const inicioContrato = new Date(item.fecha_inicio);
    const finContrato = new Date(item.fecha_fin);

    const cumpleBusqueda =
      item.name?.toLowerCase().includes(search.toLowerCase());
    
    const cumpleID = item.id.toString().includes(search);

    const cumpleFecha =
      inicioContrato <= hasta && finContrato >= desde;

    return (cumpleBusqueda || cumpleID) && cumpleFecha;
  });
}, [search, contratos, fechaDesde, fechaHasta]);

  const contratosDelClienteSeleccionado = useMemo(() => {
    if (!clienteSeleccionado) return null;
    return contratos.filter(c => Number(c.id_cliente) === clienteSeleccionado.id) || null;
  }, [clienteSeleccionado, contratos]);

  const totalPages = Math.ceil(contratosFiltrados.length / itemsPerPage);

  const pagedItems = useMemo(() => {
    const start = (page - 1) * itemsPerPage;
    return contratosFiltrados.slice(start, start + itemsPerPage);
  }, [contratosFiltrados, page]);

  const goToPage = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    console.log('formData updated:', formData);
    console.log(comisionistasSeleccionados);
  }
, [formData, comisionistasSeleccionados]);

  const obtenerModalidadDelContrato = (contrato) => {
    if (!contrato) return '';
    if (contrato.bonificado === "SI") return Modalidades.find(m => m.bonificado === "SI");
    if (contrato.unica_factura === "SI") return Modalidades.find(m => m.unica_factura === "SI");
    if(contrato.abierto === "SI") return Modalidades.find(m => m.abierto === "SI");
    return Modalidades.find(m => m.nombre === "Facturación mensual");

  }

  const claseBadgeEstado = (estado) => {
    switch ((estado || '').toLowerCase()) {
      case 'activa':
        return 'activa';
      case 'pausada':
      case 'en pausa':
        return 'pausa';
      case 'finalizada':
      case 'vencida':
        return 'finalizada';
      default:
        return 'default';
    }
  }

  const datosFacturacionDelCliente = (idCliente, idContratoActual) => {
    const ultimoContrato = contratos
      .filter(c => c.id_cliente == idCliente && c.id != idContratoActual)
      .sort((a, b) => Number(b.id) - Number(a.id))[0];

    return {
      razon_social: ultimoContrato?.razon_social || '',
      cuit: ultimoContrato?.cuit || '',
      donde: ultimoContrato?.donde || '',
    };
  };

  // Los presupuestos a aprobar visibles: los de clientes que este usuario puede ver (franquicias).
  const aAprobarVisibles = useMemo(() => presupuestosAAprobar
    .filter((p) => clientes.some((c) => String(c.id) === String(p.cliente_id)))
    .sort((a, b) => Number(b.presupuesto_id) - Number(a.presupuesto_id)),
  [presupuestosAAprobar, clientes]);

  const nombreCliente = (idCliente) =>
    clientes.find((c) => String(c.id) === String(idCliente))?.name || `Cuenta #${idCliente}`;

  // El vendedor es un usuario (tabla usuarios); id_vendedor guarda usuario.id.
  const opcionesVendedor = useMemo(() => usuarios.map((u) => ({
    ...u,
    nombre: [u.nombre || u.name || `Usuario #${u.id}`, u.email ? `(${u.email})` : ''].filter(Boolean).join(' '),
  })), [usuarios]);

  const usuarioPorId = (id) =>
    (Number(id) > 0 ? opcionesVendedor.find((u) => String(u.id) === String(id)) || null : null);

  // El vendedor de un presupuesto es quien lo creó: presupuesto.usuario_id = usuarios.id
  const vendedorDelPresupuesto = (presupuesto) => usuarioPorId(presupuesto?.usuario_id);

  // Datos del presupuesto para el contrato + vendedor (solo si el contrato todavía no tiene uno).
  const aplicarPresupuesto = (presupuesto) => {
    const vendedor = vendedorDelPresupuesto(presupuesto);
    setFormData((prev) => ({
      ...prev,
      ...camposContratoDesdePresupuesto(presupuesto),
      ...(!prev.id_vendedor && vendedor ? { id_vendedor: vendedor.id } : {}),
    }));
    if (vendedor) setVendedorSeleccionado((actual) => actual || vendedor);
    // Comisionistas cargados al confirmar el presupuesto (si tiene, reemplazan a los del formulario)
    const delPresupuesto = comisionistasDelContrato(comisionistasDePresupuesto(presupuesto));
    if (delPresupuesto.length) setComisionistasSeleccionados(delPresupuesto);
  };

  // [{ id }] → objetos de la lista de comisionistas (los que no se encuentran se descartan)
  const comisionistasDelContrato = (lista) => lista
    .map(({ id }) => comisionistas.find((c) => String(c.id) === String(id)))
    .filter(Boolean);

  // Abre el modal de alta con todo lo que ya viene de la propuesta (presupuesto confirmado)
  // y los datos de facturación del último contrato del cliente.
  const crearContratoDesdePresupuesto = (presupuesto) => {
    handleEditClick({
      ...contratoVacio,
      id_cliente: Number(presupuesto.cliente_id),
      ...datosFacturacionDelCliente(presupuesto.cliente_id, '0'),
      ...camposContratoDesdePresupuesto(presupuesto),
      id_vendedor: vendedorDelPresupuesto(presupuesto)?.id || '',
    });
  };

  const handleEditClick = (contrato) => {
    // Un contrato guardado trae el nombre en com1..3. Uno nuevo desde un presupuesto
    // trae solo el id (comisionista1..3).
    const buscarComisionista = (texto, id) =>
      (texto ? comisionistas.find(c => comisionistaCoincideConTexto(c, texto)) : null)
      || (Number(id) > 0 ? comisionistas.find(c => String(c.id) === String(id)) : null);

    setComisionistasSeleccionados(
      [
        buscarComisionista(contrato.com1, contrato.comisionista1),
        buscarComisionista(contrato.com2, contrato.comisionista2),
        buscarComisionista(contrato.com3, contrato.comisionista3),
      ].filter(Boolean) /// solo los que existan
    );

    setVendedorSeleccionado(usuarioPorId(contrato.id_vendedor));
    setModalidadSeleccionada(obtenerModalidadDelContrato(contrato));
    const clienteDelContrato = esFranquicia
      ? clienteLogueado
      : (clientes.find(c => c.id === Number(contrato.id_cliente)) || '');
    setClienteSeleccionado(clienteDelContrato);
    setContratoSeleccionado({...contrato, id_usuario: id_usuario});
    setFormData({
      ...contrato,
      id_usuario,
      ignore: '1',
      ...(esFranquicia && clienteLogueado ? { id_cliente: clienteLogueado.id } : {})
    });
    const emisorObj = Emisor.find(
      e => e.nombre === contrato.empresa  
    );

    
    
    setEmisorSeleccionado(emisorObj || null);
    const modal = new window.bootstrap.Modal(document.getElementById('editModal'));
    modal.show();
};

const totales = useMemo(() => {
  return contratosFiltrados.reduce(
    (acc, item) => {
      acc.facturado += Number(item.facturado || 0);
      acc.facturas += Number(item.facturas || 0);
      acc.montosTotal += Number(item.monto || 0);
      acc.totalComision += Number(item.comision || 0) + Number(item.comision2 || 0);
      return acc;
    },
    { facturado: 0, facturas: 0, montosTotal: 0, totalComision: 0 }
  );
}, [contratosFiltrados]);

// Suma de los costos de marketing de los contratos bonificados del vendedor
// seleccionado, tomando los que empezaron (fecha_inicio) este mes hasta hoy.
// Alimenta el aviso de la modalidad "Bonificado".
const bonificadoDelMesDelVendedor = useMemo(() => {
  const idVendedor = formData.id_vendedor;
  if (!idVendedor) return 0;

  const hoy = new Date();
  const anioMesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  const hoyISO = hoy.toISOString().split('T')[0];

  return contratos.reduce((acc, c) => {
    if (String(c.id_vendedor) !== String(idVendedor)) return acc;
    if (c.bonificado !== "SI") return acc;
    if (!c.fecha_inicio) return acc;
    if (!c.fecha_inicio.startsWith(anioMesActual)) return acc;
    if (c.fecha_inicio > hoyISO) return acc;

    const costosMarketing =
      Number(c.con_meta || 0) +
      Number(c.con_youtube || 0) +
      Number(c.con_search || 0) +
      Number(c.con_dv360 || 0) +
      Number(c.con_x || 0);

    return acc + costosMarketing;
  }, 0);
}, [contratos, formData.id_vendedor]);

// Vigencia obligatoria: inicio y fin cargados (fechas reales) y el fin no antes del inicio.
const esFechaValida = (fecha) => /^\d{4}-\d{2}-\d{2}/.test(String(fecha || '')) && !String(fecha).startsWith('0000');
const errorVigencia = !esFechaValida(formData.fecha_inicio) || !esFechaValida(formData.fecha_fin)
  ? 'La vigencia es obligatoria: cargá la fecha de inicio y la de fin.'
  : formData.fecha_fin < formData.fecha_inicio
    ? 'La fecha de fin no puede ser anterior a la de inicio.'
    : '';

const handleSave = () => {
  setShowModal(true); // mostrar modal
  setMensajeModalExito('Aguarde un momento... estamos guardando los cambios'); // mensaje de guardado

    const data = {
    ...formData,
    notas_x_mes: Number(formData.notas_x_mes) || 0,
    alcance_x_nota: Number(formData.alcance_x_nota) || 0,
    monto: Number(formData.monto) || 0,
    con_meta: Number(formData.con_meta) || 0,
    con_youtube: Number(formData.con_youtube) || 0,
    con_search: Number(formData.con_search) || 0,
    con_dv360: Number(formData.con_dv360) || 0,
    con_x: Number(formData.con_x) || 0,
  };
  axios
    .post(
      "https://panel.serviciosd.com/app_contrato_edit",
      {
        token: TOKEN,
        ...data,
      },
      {
        headers: { "Content-Type": "multipart/form-data" },
      }
    )
    .then((res) => {
      setMensajeModalExito(res.data.message || 'Los cambios se realizaron correctamente');
      setShowModal(true);
      // Un contrato nuevo (o duplicado) no tenía presupuesto antes de guardarse.
      const presupuestoAnterior = formData.id == '0' ? '' : contratoSeleccionado?.id_presupuesto;
      sincronizarEstadoPresupuestos(presupuestoAnterior, formData.id_presupuesto).then(cargarPresupuestosAAprobar);
      // Recarga el listado: aparece el contrato nuevo y se actualiza el presupuesto de los editados.
      cargarDatos();
    })
    .catch((err) => {
      console.log("Error al guardar cambios:", err);
      setMensajeModalExito('Ocurrió un error al guardar los cambios. Intentá nuevamente.');
      setShowModal(true);
    });
  };

  return (
    <div className="content flex-grow-1 crearNotaGlobal contratosPage">
      <div className='row miPerfilContainer soporteContainer'>
        <div className='col p-0'>
          <h3 id="saludo" className='headerTusNotas ml-0'>
            <i className="bi bi-bag-fill" aria-hidden="true" /> ABM Contratos
          </h3>
        </div>
      </div>
      <div className='row miPerfilContainer soporteContainer p-0 mb-3'>
        <div className="nd-tabs contratosPage__solapas" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={solapa === 'creados'}
            className={`nd-tabs__item ${solapa === 'creados' ? 'nd-tabs__item--active' : ''}`}
            onClick={() => setSolapa('creados')}
          >
            Contratos creados
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={solapa === 'aAprobar'}
            className={`nd-tabs__item ${solapa === 'aAprobar' ? 'nd-tabs__item--active' : ''}`}
            onClick={() => setSolapa('aAprobar')}
          >
            Contratos a aprobar
            {!cargandoAAprobar && (
              <span className={`nd-badge ${aAprobarVisibles.length > 0 ? 'nd-badge--primary' : 'nd-badge--info'} ms-2`}>
                {aAprobarVisibles.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {solapa === 'aAprobar' ? (
        <div className='row miPerfilContainer soporteContainer p-0'>
          <div>
            <p className="contratosPage__ayuda">
              Propuestas que el cliente ya confirmó y todavía no tienen contrato. Al crear el contrato,
              el presupuesto pasa a Aprobado.
            </p>
            {cargandoAAprobar ? (
              <div className="d-flex justify-content-center align-items-center contratosPage__cargando">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Cargando...</span>
                </div>
              </div>
            ) : aAprobarVisibles.length === 0 ? (
              <div className="contratoCard text-center text-muted">No hay contratos a aprobar.</div>
            ) : (
              <ul className="listaContratos">
                {aAprobarVisibles.map((p) => {
                  const costoMarketing = Object.values(presupuestadoPorCanal(p)).reduce((a, b) => a + b, 0);
                  return (
                    <li key={p.presupuesto_id} className="contratoCard nd-hover-elevate">
                      <div className='contratoFila'>
                        <div>
                          <div className="contratoCliente">{nombreCliente(p.cliente_id)}</div>
                          <div className="contratoMeta">Presupuesto #{p.presupuesto_id} · {p.descripcion || 'Sin nombre'}</div>
                          <div className="contratoMeta">Creado {formatearFecha(p.created_at)}</div>
                          <span className="nd-badge nd-badge--info">Confirmado</span>
                        </div>
                        <div>
                          <div className="contratoLabel">Monto total</div>
                          <div className="contratoDato">${formatearARS(precioVentaPresupuesto(p))}</div>
                          <div className="contratoLabel">Costo de marketing</div>
                          <div className="contratoDato">${formatearARS(costoMarketing)}</div>
                        </div>
                        <div>
                          <div className="contratoLabel">Notas</div>
                          <div className="contratoDato">{p.notas || '-'}</div>
                          <div className="contratoLabel">Rentabilidad · fee agencia</div>
                          <div className="contratoDato">{p.rentabilidad || 0}% · {p.fee_agencia || 0}%</div>
                        </div>
                        <div className="accionesContrato">
                          {permisoAlta && (
                            <button className="btn btn-primary btn-sm" onClick={() => crearContratoDesdePresupuesto(p)}>
                              <i className="bi bi-file-earmark-plus" aria-hidden="true" />Crear contrato
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : (
      <>
      {/* Búsqueda */}
      <div className='row miPerfilContainer soporteContainer contratosPage__barra p-0 mb-3'>
        <div className='col'>
          <div className="filtrosCard">
            {permisoAlta && (
              <button className="btnNuevoContrato btn btn-primary" onClick={() => handleEditClick(contratoVacio)}>
                <i className="bi bi-plus-lg" />Crear nuevo contrato
              </button>
            )}
            <SelectorFecha
              modo="mes"
              label="Vencimiento"
              desde={fechaDesde}
              hasta={fechaHasta}
              onChangeDesde={setFechaDesde}
              onChangeHasta={setFechaHasta}
            />
            <form className='buscadorNotasForm' onSubmit={(e) => e.preventDefault()}>
              <input
                className = 'inputBuscadorNotas'
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar contratos por cliente o id..."
              />
            </form>
          </div>
        </div>
      </div>
      <div className='row miPerfilContainer soporteContainer mt-4 p-0 mb-3'>
        <div className='col'>
          <div className="statsRow">
            <div className="statTile">
              <div className="statIcono"><i className="bi bi-cash-stack" /></div>
              <div>
                <div className="statLabel">Total listado</div>
                <div className="statValue">${formatearARS(totales.montosTotal)}</div>
              </div>
            </div>
            <div className="statTile">
              <div className="statIcono"><i className="bi bi-receipt" /></div>
              <div>
                <div className="statLabel">Cantidad facturas</div>
                <div className="statValue">{totales.facturado} / {totales.facturas}</div>
              </div>
            </div>
            <div className="statTile">
              <div className="statIcono"><i className="bi bi-percent" /></div>
              <div>
                <div className="statLabel">Total comisión</div>
                <div className="statValue">${formatearARS(totales.totalComision)}</div>
              </div>
            </div>
            <div className="statTile statTile--accion">
              <button className="btn btn-secondary w-100" onClick={() => {
                descargarExcel(contratosFiltrados, "Contratos");
              }}>
                <i className="bi bi-download me-2" />Descargar Excel
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className='row miPerfilContainer soporteContainer mt-4 p-0'>
        <div>
          {loading ? (
            <div className="d-flex justify-content-center align-items-center contratosPage__cargando">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Cargando...</span>
              </div>
            </div>
          ) : pagedItems.length === 0 ? (
            <div className="contratoCard text-center text-muted">No hay resultados.</div>
          ) : (
            <ul className="listaContratos">
              {pagedItems.map((item) => (
                <li key={item.id} className="contratoCard nd-hover-elevate">
                  <div className='contratoFila'>
                    <div>
                      <button
                        className="btn btn-link contratoCliente"
                        onClick={() => handleEditClick(item)}
                        disabled={!permisoEdicion}
                      >
                        {item.name == null ? 'Sin cliente' : item.name}
                      </button>
                      <div className="contratoMeta">ID: {item.id} · CUIT: {item.cuit}</div>
                      <div className="contratoMeta">{item.empresa}</div>
                      <div className="contratoMeta">{obtenerModalidadDelContrato(item).nombre}</div>
                      <div className="contratoMeta">
                        {Number(item.id_presupuesto) > 0 ? `Presupuesto #${item.id_presupuesto}` : 'Sin presupuesto'}
                      </div>
                      <div className={`badgeEstado ${claseBadgeEstado(item.estado)}`}>{item.estado || 'Sin estado'}</div>
                    </div>
                    <div>
                      <div className="contratoLabel">Monto total</div>
                      <div className="contratoDato">${formatearARS(item.monto)}</div>
                      <div className="contratoLabel">Avance</div>
                      <div className="contratoDato">{item.avance}</div>
                      <div className="contratoLabel">Orden de compra</div>
                      {item.orden_compra != '' ? (
                        <a className="ordenCompraLink" href={item.orden_compra} target='_blank' rel="noopener noreferrer">Ver orden de compra</a>
                      ) : (
                        <div className="contratoDato text-muted">Sin orden de compra</div>
                      )}
                    </div>
                    <div>
                      <div className="contratoLabel">Vigencia</div>
                      <div className="contratoDato">{item.fecha_inicio} → {item.fecha_fin}</div>
                      <div className="contratoLabel">Facturas emitidas</div>
                      <div className="contratoDato">{item.facturado}/{item.facturas}</div>
                    </div>
                    <div className="accionesContrato">
                      <div className="accionesContrato__grupo">
                        <button className="btn btn-outline-secondary btn-sm" onClick={() => setContratoArchivos(item)}>
                          <i className="bi bi-folder2-open" aria-hidden="true" />Archivos
                        </button>
                        <button className="btn btn-outline-secondary btn-sm" onClick={() => setContratoComentarios(item)}>
                          <i className="bi bi-chat-left-text" aria-hidden="true" />Comentarios
                        </button>
                      </div>
                      <div className="accionesContrato__grupo">
                        {permisoEdicion && (
                          <button
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => {
                              handleEditClick(item);
                              setFormData(prev => ({
                                ...prev,
                                id: "0",
                                id_presupuesto: ""
                              }));
                            }}
                          >
                            <i className="bi bi-copy" />Duplicar contrato
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Paginación */}
          <div className="paginacionContratos">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => goToPage(page - 1)}
              disabled={page === 1}
            >
              <i className="bi bi-chevron-left" />
            </button>
            <span>Página {page} de {totalPages || 1}</span>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => goToPage(page + 1)}
              disabled={page === totalPages}
            >
              <i className="bi bi-chevron-right" />
            </button>
          </div>
        </div>
      </div>

      </>
      )}

      {/* Modal */}
      <div className="modal fade" id="editModal" tabIndex="-1" aria-hidden="true">
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                {contratoSeleccionado?.id === '0' ? "Nuevo contrato" : "Editar contrato"}
              </h5>
              <button
                type="button"
                className="btn-close"
                data-bs-dismiss="modal"
              ></button>
            </div>

            <div className="modal-body">
              {contratoSeleccionado && (
                <>
                <div className="seccionTitulo">Datos generales</div>
                {/* cliente */}
                  {esFranquicia ? (
                    <div className="mb-3">
                      <label className="form-label">Cliente</label>
                      <input
                        type="text"
                        className="form-control"
                        value={clienteLogueado?.name || ''}
                        disabled
                        readOnly
                      />
                    </div>
                  ) : (
                  <SelectorConBuscador
                    title="Cliente"
                    options={clientes}
                    selectedOption={clienteSeleccionado}
                    onSelect={(cliente) => {
                      setClienteSeleccionado(cliente);
                      setFormData(prev => ({
                        ...prev,
                        id_cliente: cliente.id,
                        id_presupuesto: '',
                        ...datosFacturacionDelCliente(cliente.id, prev.id)
                      }));
                    }}
                    onClear={() => {
                      setClienteSeleccionado('');
                      setFormData(prev => ({
                        ...prev,
                        id_cliente: '',
                        id_presupuesto: ''
                      }));
                    }}
                    />
                  )}
                  {clienteSeleccionado && (
                  <div className="mb-3">
                    <label className="form-label">Contratos del cliente: {clienteSeleccionado.name}</label>
                    <ul>
                      {contratosDelClienteSeleccionado
                      .sort((a, b) => b.id - a.id).filter(c => c.fecha_fin >= new Date().toISOString().split('T')[0])
                      .map((contrato) => (
                        <li key={contrato.id}>
                          id: {contrato.id} - monto: {contrato.monto} - {contrato.fecha_inicio} a {contrato.fecha_fin}
                        </li>
                    ))}
                    </ul>
                  </div>
                  )}

                  
                  {/* Vendedor (obligatorio) */}
                  <SelectorConBuscador
                    title="Vendedor *"
                    options={opcionesVendedor}
                    selectedOption={vendedorSeleccionado}
                    onSelect={(option) => {
                      setVendedorSeleccionado(option);
                      setFormData(prev => ({ ...prev, id_vendedor: option.id }));
                    }}
                    onClear={() => {
                      setVendedorSeleccionado(null);
                      setFormData(prev => ({ ...prev, id_vendedor: '' }));
                    }}
                  />
                  {!formData.id_vendedor && (
                    <div className="text-danger mb-3 nd-text-sm">
                      El vendedor es obligatorio.
                    </div>
                  )}

                  <SelectorFecha
                    className="mb-3"
                    bloque
                    label="Vigencia"
                    etiquetaDesde="Inicio"
                    etiquetaHasta="Fin"
                    desde={formData.fecha_inicio}
                    hasta={formData.fecha_fin}
                    onChangeDesde={(v) => setFormData((f) => ({ ...f, fecha_inicio: v }))}
                    onChangeHasta={(v) => setFormData((f) => ({ ...f, fecha_fin: v }))}
                  />
                  {errorVigencia && (
                    <div className="text-danger mb-3 nd-text-sm">{errorVigencia}</div>
                  )}
                  <SelectorConBuscador 
                    title="Emisor"
                    options={Emisor}
                    selectedOption={EmisorSeleccionado}
                    onSelect={(option) => {
                      setEmisorSeleccionado(option);
                      setFormData(prev => ({
                        ...prev,
                        empresa: option.nombre
                      }));
                    }}
                    onClear={() => {
                      setEmisorSeleccionado(null);
                      setFormData(prev => ({
                        ...prev,
                        empresa: ''
                      }));
                    }} 
                  />

                  {/* Razon social */}
                  <div className="mb-3">
                    <label className="form-label">Razon social</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.razon_social || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, razon_social: e.target.value })
                      }
                    />
                  </div>
                  {/* Cuit */}
                  <div className="mb-3">
                    <label className="form-label">Cuit</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.cuit}
                      onChange={(e) =>
                        setFormData({ ...formData, cuit: e.target.value })
                      }
                    />
                  </div>
                  {/* correo */}
                  <div className="mb-3">
                    <label className="form-label">Correo a donde enviar la factura</label>
                    <input
                      type="email"
                      className="form-control"
                      value={formData.donde || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, donde: e.target.value })
                      }
                    />
                  </div>

                  <div className="seccionTitulo">Presupuesto</div>
                  {!formData.id_cliente ? (
                    <div className="contratosPage__ayuda mb-3">Elegí un cliente para ver sus presupuestos.</div>
                  ) : cargandoPresupuestos ? (
                    <div className="contratosPage__ayuda mb-3">Cargando presupuestos…</div>
                  ) : presupuestosElegibles.length === 0 ? (
                    <div className="contratosPage__ayuda mb-3">
                      El cliente no tiene presupuestos confirmados. En Comercial › Presupuestos, confirmá
                      el que el cliente aprobó.
                    </div>
                  ) : (
                    <>
                      <SelectorConBuscador
                        title="Presupuesto"
                        options={presupuestosElegibles}
                        selectedOption={presupuestoSeleccionado}
                        onSelect={aplicarPresupuesto}
                        onClear={() => setFormData((prev) => ({ ...prev, id_presupuesto: '' }))}
                      />
                      {presupuestoSeleccionado && (
                        <div className="contratosPage__ayuda mb-3">
                          Monto, márgenes y costos de marketing precargados desde el presupuesto.
                          {!estaAprobado(presupuestoSeleccionado) && ' Al guardar el contrato, el presupuesto pasa a Aprobado.'}
                        </div>
                      )}
                    </>
                  )}

                  <div className="seccionTitulo">Modalidad y montos</div>
                  <SelectorConBuscador
                    title="Modalidad"
                    options={Modalidades}
                    selectedOption={ModalidadSeleccionada}
                    onSelect={(option) => {
                      setModalidadSeleccionada(option);
                      setFormData(prev => ({
                        ...prev,
                        bonificado: option.bonificado,
                        unica_factura: option.unica_factura,
                        abierto: option.abierto,
                      }));
                    }}
                    onClear={() => {
                      setModalidadSeleccionada(null);
                      setFormData(prev => ({
                        ...prev,
                        bonificado: "NO",
                        unica_factura: "NO",
                        abierto: "NO",
                      }));
                    }}
                  />
              {ModalidadSeleccionada?.bonificado === "SI" && (
                <div className="mb-3 nd-text-base nd-fw-medium">
                  Hasta el momento lleva ${formatearARS(bonificadoDelMesDelVendedor)} bonificados en el mes
                </div>
              )}
              { ModalidadSeleccionada?.abierto === "SI" && (
                <>
                {/* Margen */}
                  <div className="mb-3">
                  <InputNumerico
                    title=" Margen noticias(d)"
                    selectedValue={formData.margen || '0'}
                    isPercentual ={true}
                    min={0}
                    max={99.9}
                    onSelect={(value) => setFormData({ ...formData, margen: value })}
                    onClear={() => setFormData({ ...formData, margen: '0' })}
                    isDecimal={true}
                  />
                  </div>  

                  <div className="mb-3">
                    <InputNumerico
                      title=" Margen agencia(tercero)"
                      selectedValue={formData.margenTercero || '0'}
                      isPercentual ={true}
                      min={0}
                      max={99.9}
                      onSelect={(value) => setFormData({ ...formData, margenTercero: value })}
                      onClear={() => setFormData({ ...formData, margenTercero: '0' })}
                      isDecimal={true}
                    />
                  </div>    


                  {/* Comision */}
                  <div className="mb-3">
                  {comisionistasSeleccionados.length > 0 && (
                    <InputNumerico
                      title="Comision total ($)"
                      selectedValue={Number(formData.comision) + Number(formData.comision2)}
                      isPercentual ={true}
                      min={0}
                      max={99.9}
                      isDecimal={true}
                    />
                  )}

                  <SelectorConBuscador
                    title="Comisionistas (Máx 3)"
                    options={comisionistas}
                    selectedOption={''}
                    onSelect={(option) => { seleccionarComisionista(option)}}
                  />
                  {comisionistasSeleccionados.length > 0 && (
                  <div className="mb-3">
                    <ul>
                      {comisionistasSeleccionados.map((comisionista, index) => {
                        const campoPorcentaje = CAMPOS_PORCENTAJE[index];


                        return (
                          <li
                            key={comisionista.id}
                            className="contratosPage__comisionista"
                          >
                            <span className="mt-2 nd-text-md">
                              {comisionista.nombre}
                            </span>

                            <span className="contratosPage__comisionistaPorcentaje">
                              <InputNumerico
                                selectedValue={formData[campoPorcentaje] || '0'}
                                isPercentual={true}
                                min={0}
                                max={99.9}
                                onSelect={(value) =>
                                  actualizarPorcentajeComisionista(campoPorcentaje, value)
                                }
                              />
                            </span>

                            <button
                              type="button"
                              onClick={() => eliminarComisionista(comisionista.id)}
                              className="btn btn-link contratosPage__quitarComisionista"
                              aria-label="Quitar comisionista"
                            >
                              ✕
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  )}
                  </div> 
                    </>
                  )}
                  {(ModalidadSeleccionada?.nombre == "Facturación mensual" 
                    || ModalidadSeleccionada?.nombre == "Unica factura") && 
                  (<>
                  <InputNumerico
                    title="Monto ($)"
                    selectedValue={formData.monto || ''}
                    isMoney={true}
                    isPercentual={false}
                    onSelect={(value) =>
                      setFormData({
                        ...formData,
                        monto: value
                      })
                    }
                    onClear={() =>
                      setFormData({
                        ...formData,
                        monto: 0
                      })
                    }
                    max={999999999999}
                  />

                  {comisionistasSeleccionados.length > 0 && (
                    <InputNumerico
                      title="Comision total ($)"
                      selectedValue={Number(formData.comision) + Number(formData.comision2)}
                      isPercentual ={true}
                      min={0}
                      max={99.9}
                      isDecimal={true}
                    />
                  )}
                  <SelectorConBuscador
                    title="Comisionistas (Máx 3)"
                    options={comisionistas}
                    selectedOption={''}
                    onSelect={(option) => { seleccionarComisionista(option)}}
                  />
                  {comisionistasSeleccionados.length > 0 && (
                    console.log('comisionistasSeleccionados adentro de lenght:', comisionistasSeleccionados) ||
                  <div className="mb-3">
                    <ul>
                      {comisionistasSeleccionados.map((comisionista, index) => {
                       const porcentajeCampo = CAMPOS_PORCENTAJE[index];

                        return (
                          <li 
                            key={comisionista.id} 
                            className="contratosPage__comisionista"
                          >
                            <span className="mt-2 nd-text-md">
                              {comisionista.nombre}
                            </span>
                            <span className="contratosPage__comisionistaPorcentaje">
                              <InputNumerico
                                title=""
                                selectedValue={formData[porcentajeCampo] || '0'}
                                isPercentual={true}
                                min={0}
                                max={99.9}
                                onSelect={(value) => actualizarPorcentajeComisionista(porcentajeCampo, value)}
                              />
                            </span>
                            <span className="mt-2 nd-text-md">
                              {"$" +(Number(formData.monto) * (Number(formData[porcentajeCampo]) / 100)) }
                            </span>

                            <button
                              type="button"
                              onClick={() => eliminarComisionista(comisionista.id)}
                              className="btn btn-link contratosPage__quitarComisionista"
                              aria-label="Quitar comisionista"
                            >
                              ✕
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  )}
                  </>)}

                <div className="seccionTitulo">Condiciones</div>
                <Checkbox
                  title="Requiere pago de sellos"
                  value={formData.requiere_pago === "SI"}
                  onChange={(value) => setFormData({ ...formData, requiere_pago: value ? "SI" : "NO" })}
                />
                <Checkbox 
                  title="Lleva certificacion"
                  value={formData.lleva_certificacion === "SI"}
                  onChange={(value) => setFormData({ ...formData, lleva_certificacion: value ? "SI" : "NO" })}
                />
                <Checkbox 
                  title="El contrato se aprueba sin orden"
                  value={formData.con_orden === "NO"}
                  onChange={(value) => setFormData({ ...formData, con_orden: value ? "NO" : "SI" })}
                />
                {formData.con_orden === "SI" && (
                <FileInput
                  title="Orden de compra"
                  accept = "*"
                  onChange={(file) => setFormData({ ...formData, orden_compra: file })}
                  multiple={false}
                  onClear={() => setFormData({ ...formData, orden_compra: '' })}
                />
                )}
                {formData.orden_compra && (typeof formData.orden_compra === "string") &&  formData.orden_compra.includes('http') && (
                <div className="contratosPage__ordenCargada mb-3">
                  <i className="bi bi-file-earmark-check" aria-hidden="true" />
                  <span>
                    Orden de compra cargada:{' '}
                    <a href={formData.orden_compra} target="_blank" rel="noopener noreferrer">
                      {formData.orden_compra.split('/').pop()}
                    </a>
                    <span className="contratosPage__ayuda"> · subí otro archivo solo si querés reemplazarla</span>
                  </span>
                </div>
                )}
                  <div className="seccionTitulo">Costos marketing</div>
                  <InputNumerico
                    title="Meta"
                    selectedValue={formData.con_meta || ''}
                    isMoney={true}
                    isPercentual={false}
                    onSelect={(value) => setFormData({ ...formData, con_meta: value })}
                    onClear={() => setFormData({ ...formData, con_meta: 0 })}
                    max={999999999999}
                  />
                  <InputNumerico
                    title="Youtube"
                    selectedValue={formData.con_youtube || ''}
                    isMoney={true}
                    isPercentual={false}
                    onSelect={(value) => setFormData({ ...formData, con_youtube: value })}
                    onClear={() => setFormData({ ...formData, con_youtube: 0 })}
                    max={999999999999}
                  />
                  <InputNumerico
                    title="Search"
                    selectedValue={formData.con_search || ''}
                    isMoney={true}
                    isPercentual={false}
                    onSelect={(value) => setFormData({ ...formData, con_search: value })}
                    onClear={() => setFormData({ ...formData, con_search: 0 })}
                    max={999999999999}
                  />
                  <InputNumerico
                    title="Dv 360"
                    selectedValue={formData.con_dv360 || ''}
                    isMoney={true}
                    isPercentual={false}
                    onSelect={(value) => setFormData({ ...formData, con_dv360: value })}
                    onClear={() => setFormData({ ...formData, con_dv360: 0 })}
                    max={999999999999}
                  />
                  <InputNumerico
                    title="X"
                    selectedValue={formData.con_x || ''}
                    isMoney={true}
                    isPercentual={false}
                    onSelect={(value) => setFormData({ ...formData, con_x: value })}
                    onClear={() => setFormData({ ...formData, con_x: 0 })}
                    max={999999999999}
                  />

                </>
              )}

            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                data-bs-dismiss="modal"
              >
                Cerrar
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                data-bs-dismiss="modal"
                onClick={() => eliminarContrato(formData.id, contratoSeleccionado?.id_presupuesto)}
                disabled={formData.id == '0'}

              >
                Eliminar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleSave()}
                disabled={!formData.razon_social || !formData.id_vendedor || Boolean(errorVigencia)}
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      </div>
      <ModalMensaje
        show={showModal}
        mensaje={mensajeModalExito}
        onClose={() => setShowModal(false)}  // 👈 cierra solo con la cruz
      />
      <ModalComentariosContrato
        contrato={contratoComentarios}
        onHide={() => setContratoComentarios(null)}
        token={TOKEN}
        idUsuario={id_usuario}
        puedeAgregar={permisoEdicion}
      />
      <ModalArchivosContrato
        contrato={contratoArchivos}
        onHide={() => setContratoArchivos(null)}
        token={TOKEN}
        idUsuario={id_usuario}
      />
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} />

    </div>
  );
};

export default AbmContratos;