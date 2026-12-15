const BASE_URL =
  process.env.NODE_ENV === "production"
    ? "https://services.noticiasd.com"
    : "/services";

const headers = (token) => ({
  Authorization: `Bearer ${token}`,
});

const jsonHeaders = (token) => ({
  ...headers(token),
  "Content-Type": "application/json",
});

export const obtenerPresupuestosPorUser = async (token, usuario_id) => {
  const url = (usuario_id && usuario_id !== 0) 
    ? `${BASE_URL}/presupuestos?usuario_id=${usuario_id}` 
    : `${BASE_URL}/presupuestos`;

  const res = await fetch(url, {
    headers: headers(token),
  });
  
  if (!res.ok) return null;
  return res.json();
};

export const crearPresupuesto = async (token, payload) => {
  const res = await fetch(`${BASE_URL}/presupuestos`, {
    method: "POST",
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    console.error("Error al crear el presupuesto:", errorData);
    throw new Error("Error al guardar el presupuesto");
  }
  return res.json();
};

export const actualizarPresupuesto = async (token, presupuesto_id, payload) => {
  const res = await fetch(`${BASE_URL}/presupuestos/${presupuesto_id}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    console.error("Error al editar el presupuesto:", errorData);
    throw new Error("Error al actualizar el presupuesto");
  }
  return res.json();
};

export const eliminarPresupuesto = async (token, presupuesto_id) => {
  const res = await fetch(`${BASE_URL}/presupuestos/${presupuesto_id}`, {
    method: "DELETE",
    headers: headers(token),
  });
  if (!res.ok) throw new Error("Error al eliminar el presupuesto");
  
  if (res.status === 204) return true;
  return res.json().catch(() => true);
};
// estado: "en_revision" | "aprobado"
// extra: campos que se guardan junto con el cambio de estado (ej. las condiciones al confirmar).
export const cambiarEstadoPresupuesto = async (token, presupuesto_id, estado, extra = {}) => {
  const res = await fetch(`${BASE_URL}/presupuestos/${presupuesto_id}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify({ estado, ...extra }),
  });
  if (!res.ok) throw new Error("Error al cambiar el estado del presupuesto");
  return res.json().catch(() => true);
};

// Presupuestos de un cliente (para asociarlos a un contrato o cargarles gastos).
export const obtenerPresupuestosPorCliente = async (token, cliente_id) => {
  const res = await fetch(`${BASE_URL}/presupuestos?cliente_id=${cliente_id}`, {
    headers: headers(token),
  });
  if (!res.ok) throw new Error("Error al obtener los presupuestos del cliente");
  const data = await res.json();
  // Si el back todavía no filtra por cliente_id, se filtra acá.
  return (Array.isArray(data) ? data : []).filter(
    (p) => String(p.cliente_id) === String(cliente_id)
  );
};

/* ---------- Gastos (tabla propia `gastos` en la DB) ----------
 * Gasto: { gasto_id, presupuesto_id, nota_id, nota_titulo, canal, monto, fecha, descripcion,
 *          usuario_id, created_at, updated_at }
 * canal: "dv360" | "Meta" | "Youtube" | "X" | "Search" | "Otro" (mismos nombres que presupuesto.productos[].producto)
 */
// filtros: { presupuesto_id, nota_id } (al menos uno)
export const obtenerGastos = async (token, filtros = {}) => {
  const params = new URLSearchParams(
    Object.entries(filtros).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const res = await fetch(`${BASE_URL}/gastos?${params}`, {
    headers: headers(token),
  });
  if (!res.ok) throw new Error("Error al obtener los gastos");
  return res.json();
};

// payload incluye presupuesto_id y nota_id
export const crearGasto = async (token, payload) => {
  const res = await fetch(`${BASE_URL}/gastos`, {
    method: "POST",
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Error al guardar el gasto");
  return res.json();
};

export const actualizarGasto = async (token, gasto_id, payload) => {
  const res = await fetch(`${BASE_URL}/gastos/${gasto_id}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Error al actualizar el gasto");
  return res.json();
};

export const eliminarGasto = async (token, gasto_id) => {
  const res = await fetch(`${BASE_URL}/gastos/${gasto_id}`, {
    method: "DELETE",
    headers: headers(token),
  });
  if (!res.ok) throw new Error("Error al eliminar el gasto");
  if (res.status === 204) return true;
  return res.json().catch(() => true);
};

// Orden de compra del presupuesto (panel). La URL del archivo vuelve después en
// GET /presupuestos, en presupuesto.orden_compra (columna archivo_url en la base).
export const subirArchivoPresupuesto = async (token, id_presupuesto, archivo) => {
  const formData = new FormData();
  formData.append("token", token);
  formData.append("id_presupuesto", id_presupuesto);
  formData.append("archivo", archivo);
  const res = await fetch("https://panel.serviciosd.com/app_presupuesto_subir_archivo", {
    method: "POST",
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status === "false" || data?.status === false) {
    throw new Error(data?.message || "Error al subir el archivo del presupuesto");
  }
  return data;
};
