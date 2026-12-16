import { obtenerPresupuestosPorCliente, obtenerGastos, crearGasto } from '@/api/presupuestosApi';
import {
  CANALES,
  presupuestadoPorCanal,
  cantidadNotasPresupuesto,
  dividirEnPartes,
  estaAprobado,
  esPlan,
} from '@/shared/utils/presupuestoContrato';

const hoyISO = () => new Date().toISOString().split('T')[0];

// Descripción con la que se guardan los gastos generados por un plan: así se reconocen después.
export const DESCRIPCION_GASTO_PLAN = 'Generado al distribuir la nota (plan)';
export const esGastoDePlan = (gasto) => gasto?.descripcion === DESCRIPCION_GASTO_PLAN;

/** Plan del cliente: presupuesto aprobado y marcado como plan. Si hay varios, el más reciente. */
export const planDelCliente = async (token, idCliente) => {
  const presupuestos = await obtenerPresupuestosPorCliente(token, idCliente);
  return (Array.isArray(presupuestos) ? presupuestos : [])
    .filter((p) => estaAprobado(p) && esPlan(p))
    .sort((a, b) => Number(b.presupuesto_id) - Number(a.presupuesto_id))[0] || null;
};

/**
 * Al enviar a distribuir una nota de un cliente con plan, genera sus gastos como el modo
 * Normal de Gastos: por plataforma, la parte siguiente de (costo de marketing ÷ cantidad de notas).
 *
 * Devuelve { estado, presupuesto, montosDistribucion, fallidos }:
 *  - sin_plan:    el cliente no tiene un plan aprobado (no se hace nada)
 *  - ya_generado: la nota ya tenía gastos en el plan (republicar no duplica)
 *  - sin_notas:   el plan ya usó todas sus notas
 *  - generado:    montosDistribucion = { monto_meta: …, … } para guardar en Distribución
 */
export const generarGastosDePlan = async ({ token, idCliente, idGeneracion, titulo, usuarioId }) => {
  if (!idCliente || !idGeneracion) return { estado: 'sin_plan' };
  const presupuesto = await planDelCliente(token, idCliente);
  if (!presupuesto) return { estado: 'sin_plan' };

  const respuesta = await obtenerGastos(token, { presupuesto_id: presupuesto.presupuesto_id });
  const gastos = Array.isArray(respuesta) ? respuesta : [];
  if (gastos.some((g) => String(g.nota_id) === String(idGeneracion))) {
    return { estado: 'ya_generado', presupuesto };
  }

  const cantidad = cantidadNotasPresupuesto(presupuesto);
  const parte = new Set(gastos.map((g) => String(g.nota_id))).size;
  if (parte >= cantidad) return { estado: 'sin_notas', presupuesto };

  const presupuestado = presupuestadoPorCanal(presupuesto);
  const aGenerar = CANALES
    .map((canal) => ({ canal, monto: dividirEnPartes(presupuestado[canal.id], cantidad)[parte] }))
    .filter(({ monto }) => monto > 0);

  const resultados = await Promise.allSettled(aGenerar.map(({ canal, monto }) => crearGasto(token, {
    presupuesto_id: Number(presupuesto.presupuesto_id),
    nota_id: idGeneracion,
    nota_titulo: titulo,
    canal: canal.id,
    monto,
    fecha: hoyISO(),
    descripcion: DESCRIPCION_GASTO_PLAN,
    usuario_id: Number(usuarioId),
  })));

  const montosDistribucion = aGenerar.reduce((acc, { canal, monto }, i) => (
    resultados[i].status === 'fulfilled' ? { ...acc, [canal.campoDistribucion]: monto } : acc
  ), {});
  const fallidos = resultados.filter((r) => r.status === 'rejected').length;

  return { estado: 'generado', presupuesto, montosDistribucion, fallidos };
};
