// Relación contrato → presupuesto (calculadora) → gastos.
// Los nombres de canal son los de presupuesto.productos[].producto que guarda la calculadora.

// campoDistribucion: monto de esa plataforma en distribucion-generaciones (pantalla Distribución).
export const CANALES = [
  { id: 'Meta', nombre: 'Meta', campoContrato: 'con_meta', campoDistribucion: 'monto_meta' },
  { id: 'dv360', nombre: 'DV360', campoContrato: 'con_dv360', campoDistribucion: 'monto_dv360' },
  { id: 'X', nombre: 'X', campoContrato: 'con_x', campoDistribucion: 'monto_x' },
  { id: 'Youtube', nombre: 'YouTube', campoContrato: 'con_youtube', campoDistribucion: 'monto_youtube' },
  { id: 'Search', nombre: 'Search', campoContrato: 'con_search', campoDistribucion: 'monto_search' },
];

// Estados del presupuesto:
//  1. en_revision: recién generado, esperando que el cliente dé el OK.
//  2. confirmado:  el cliente dio el OK (botón en el listado); ya se puede asignar a un contrato.
//  3. aprobado:    tiene un contrato creado con ese presupuesto (se aprueba al guardar el contrato).
// Quitarlo del contrato lo vuelve a confirmado, salvo que ya tenga gastos.
export const ESTADO_EN_REVISION = 'en_revision';
export const ESTADO_CONFIRMADO = 'confirmado';
export const ESTADO_APROBADO = 'aprobado';

const ESTADOS = {
  [ESTADO_EN_REVISION]: { texto: 'En revisión', badge: 'nd-badge nd-badge--warning' },
  [ESTADO_CONFIRMADO]: { texto: 'Confirmado', badge: 'nd-badge nd-badge--info' },
  [ESTADO_APROBADO]: { texto: 'Aprobado', badge: 'nd-badge nd-badge--success' },
};

// Los presupuestos viejos no tienen estado: cuentan como en revisión.
export const estadoDe = (presupuesto) => (ESTADOS[presupuesto?.estado] ? presupuesto.estado : ESTADO_EN_REVISION);
export const estaEnRevision = (presupuesto) => estadoDe(presupuesto) === ESTADO_EN_REVISION;
export const estaConfirmado = (presupuesto) => estadoDe(presupuesto) === ESTADO_CONFIRMADO;
export const estaAprobado = (presupuesto) => estadoDe(presupuesto) === ESTADO_APROBADO;

export const textoEstado = (presupuesto) => ESTADOS[estadoDe(presupuesto)].texto;
export const claseBadgeEstado = (presupuesto) => ESTADOS[estadoDe(presupuesto)].badge;

export const nombreCanal = (id) => CANALES.find((c) => c.id === id)?.nombre || id || '';

const productoDe = (presupuesto, canal) =>
  (presupuesto?.productos || []).find(
    (p) => String(p.producto).toLowerCase() === String(canal).toLowerCase()
  );

/** Costo de marketing presupuestado por canal: { Meta: 1000, Youtube: 0, … } */
export const presupuestadoPorCanal = (presupuesto) =>
  CANALES.reduce((acc, canal) => {
    acc[canal.id] = Number(productoDe(presupuesto, canal.id)?.costo_marketing || 0);
    return acc;
  }, {});

/** Precio de venta total del presupuesto (suma de productos). */
export const precioVentaPresupuesto = (presupuesto) =>
  (presupuesto?.productos || []).reduce((acc, p) => acc + Number(p.precio_venta || 0), 0);

// El back puede devolver booleanos como true/false, 1/0 o "1"/"0".
export const esVerdadero = (valor) => valor === true || valor === 1 || valor === '1' || valor === 'true';

/**
 * Plan: se marca al confirmar. Los gastos no se cargan a mano: cada nota del cliente que se
 * envía a distribuir genera su gasto (costo de marketing ÷ cantidad de notas, como en Normal).
 */
export const esPlan = (presupuesto) => esVerdadero(presupuesto?.es_plan);

/**
 * URL de la orden de compra del presupuesto. En la base está en la columna archivo_url y
 * GET /presupuestos la devuelve como orden_compra; se aceptan los dos nombres.
 */
export const ordenCompraDePresupuesto = (presupuesto) =>
  presupuesto?.orden_compra || presupuesto?.archivo_url || '';

/** Condiciones que se cargan al confirmar el presupuesto (booleanos en el presupuesto). */
export const condicionesDePresupuesto = (presupuesto) => ({
  requiere_pago_sellos: esVerdadero(presupuesto?.requiere_pago_sellos),
  lleva_certificacion: esVerdadero(presupuesto?.lleva_certificacion),
  aprueba_sin_orden: esVerdadero(presupuesto?.aprueba_sin_orden),
});

/**
 * Comisionistas (hasta 3) que se cargan al confirmar. Se guardan en el presupuesto con los
 * mismos nombres de campo que el contrato, para precargarlo tal cual.
 */
const CAMPOS_COMISIONISTAS = [
  ['comisionista1', 'porcentaje_comision'],
  ['comisionista2', 'porcentaje_comision2'],
  ['comisionista3', 'porcentaje_comision3'],
];
export const MAX_COMISIONISTAS = CAMPOS_COMISIONISTAS.length;

/** Comisionistas guardados en un presupuesto (o contrato): [{ id, porcentaje }] */
export const comisionistasDePresupuesto = (presupuesto) => CAMPOS_COMISIONISTAS
  .map(([campoId, campoPorcentaje]) => ({
    id: presupuesto?.[campoId],
    porcentaje: String(Number(presupuesto?.[campoPorcentaje]) || 0),
  }))
  .filter((c) => Number(c.id) > 0)
  .map((c) => ({ ...c, id: String(c.id) }));

/** [{ id, porcentaje }] → { comisionista1, porcentaje_comision, … } (los vacíos en '' / '0') */
export const camposComisionistas = (lista) => CAMPOS_COMISIONISTAS.reduce((acc, [campoId, campoPorcentaje], i) => ({
  ...acc,
  [campoId]: lista[i]?.id || '',
  [campoPorcentaje]: lista[i] ? String(Number(lista[i].porcentaje) || 0) : '0',
}), {});

/**
 * Campos del contrato que se precargan al asociarle un presupuesto:
 * "Modalidad y montos" (monto, margen, margen tercero), "Costos marketing" (con_*) y
 * "Condiciones" (sellos, certificación, sin orden y la orden de compra, en formato SI/NO del contrato)
 * y los comisionistas con su porcentaje.
 * La modalidad de facturación la sigue eligiendo el usuario.
 */
export const camposContratoDesdePresupuesto = (presupuesto) => {
  const porCanal = presupuestadoPorCanal(presupuesto);
  const campos = {
    id_presupuesto: presupuesto.presupuesto_id,
    monto: precioVentaPresupuesto(presupuesto),
    margen: Number(presupuesto.rentabilidad || 0),
    margenTercero: Number(presupuesto.fee_agencia || 0),
  };
  CANALES.forEach((canal) => {
    if (canal.campoContrato) campos[canal.campoContrato] = porCanal[canal.id];
  });
  const condiciones = condicionesDePresupuesto(presupuesto);
  campos.requiere_pago = condiciones.requiere_pago_sellos ? 'SI' : 'NO';
  campos.lleva_certificacion = condiciones.lleva_certificacion ? 'SI' : 'NO';
  campos.con_orden = condiciones.aprueba_sin_orden ? 'NO' : 'SI';
  const orden = ordenCompraDePresupuesto(presupuesto);
  if (orden) campos.orden_compra = orden;
  // Comisionistas: solo si el presupuesto tiene, para no borrar los que ya tenga el contrato
  const comisionistas = comisionistasDePresupuesto(presupuesto);
  if (comisionistas.length) Object.assign(campos, camposComisionistas(comisionistas));
  return campos;
};

/** Opciones para SelectorConBuscador (usa `nombre`). */
export const opcionPresupuesto = (presupuesto) => ({
  ...presupuesto,
  id: presupuesto.presupuesto_id,
  nombre: `#${presupuesto.presupuesto_id} · ${presupuesto.descripcion || 'Sin nombre'} (${textoEstado(presupuesto)})`,
});

/** Montos por plataforma de una nota en Distribución, a partir de las filas de distribucion-generaciones. */
export const montosDistribucionPorCanal = (filas) => {
  const lista = Array.isArray(filas) ? filas : (filas ? [filas] : []);
  return CANALES.reduce((acc, canal) => {
    acc[canal.id] = lista.reduce((suma, fila) => suma + Number(fila?.[canal.campoDistribucion] || 0), 0);
    return acc;
  }, {});
};

/** Divide un total en n partes con 2 decimales; la última absorbe el redondeo (la suma da exacto). */
export const dividirEnPartes = (total, n) => {
  const partes = Math.max(1, Math.floor(Number(n) || 1));
  const base = Math.floor((Number(total || 0) / partes) * 100) / 100;
  const ultima = Math.round((Number(total || 0) - base * (partes - 1)) * 100) / 100;
  return Array.from({ length: partes }, (_, i) => (i === partes - 1 ? ultima : base));
};

/** Cantidad de notas del presupuesto (campo `notas` de la calculadora), mínimo 1. */
export const cantidadNotasPresupuesto = (presupuesto) => Math.max(1, Math.floor(Number(presupuesto?.notas) || 1));
