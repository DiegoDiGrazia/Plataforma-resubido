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

// Feed

export const crearFeed = (token, clientId, name) =>
  fetch(`${BASE_URL}/feed`, {
    method: "POST",
    headers: jsonHeaders(token),

    body: JSON.stringify({ client_id: clientId, name }),
  }).then((r) => r.json());

export const obtenerFeedsPorCliente = (token, clientId) =>
  fetch(`${BASE_URL}/feed/client/${clientId}`, {
    headers: headers(token),

  }).then((r) => r.json());


export const actualizarFeed = (token, feedId, data) =>
  fetch(`${BASE_URL}/feed/${feedId}`, {
    method: "PATCH",
    headers: jsonHeaders(token),

    body: JSON.stringify(data),
  }).then((r) => r.json());

export const eliminarFeed = (token, feedId) =>
  fetch(`${BASE_URL}/feed/${feedId}`, {
    method: "DELETE",
    headers: headers(token),

  });

// Notas de un feed

export const agregarNotaAFeed = (token, feedId, generacionId, prioritaria = false, idNoti = null) =>
  fetch(`${BASE_URL}/feed/${feedId}/notes`, {
    method: "POST",
    headers: jsonHeaders(token),
    body: JSON.stringify({ ...(generacionId != null && { generacion_id: generacionId }), prioritaria, ...(idNoti != null && { id_noti: idNoti }) }),
  }).then((r) => r.json());


export const quitarNotaDeFeed = (token, feedId, generacionId) =>
  fetch(`${BASE_URL}/feed/${feedId}/notes/${generacionId}`, {
    method: "DELETE",
    headers: headers(token),
  });

// Distribucion Generaciones

export const editarDistribucionGeneracion = (token, generacion_id, data) =>
  fetch(`${BASE_URL}/distribucion-generaciones/by-generacion/${generacion_id}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify(data),
  }).then((r) => r.json());



// Igual que editarDistribucionGeneracion, pero rechaza si el back responde con error
// (para poder avisarle al usuario). Los usos viejos siguen con la versión que no rechaza.
export const actualizarDistribucionGeneracion = async (token, generacion_id, data) => {
  const res = await fetch(`${BASE_URL}/distribucion-generaciones/by-generacion/${generacion_id}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify(data),
  });
  const respuesta = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(respuesta?.detail || "Error al guardar la distribución");
  return respuesta;
};

export const eliminarDistribucionGeneracion = (token, id) =>
  fetch(`${BASE_URL}/distribucion-generaciones/${id}`, {
    method: "DELETE",
    headers: headers(token),
  });

export const obtenerDistribucionGeneracion = async (token, generacion_id) => {
  const response = await fetch(`${BASE_URL}/distribucion-generaciones/${generacion_id}`, {
    headers: headers(token),
  });
  if (!response.ok) return null;
  return response.json();
};

export const obtenerDistribucionPorFechaVencimiento = async (token, fecha_vencimiento_desde, fecha_vencimiento_hasta) => {
  const response = await fetch(`${BASE_URL}/distribucion-generaciones/by_fecha_vencimiento/${fecha_vencimiento_desde}/${fecha_vencimiento_hasta}`, {
    headers: headers(token),
  });
  if (!response.ok) return [];
  return response.json();
};

// Generaciones

export const obtenerGeneracion = async (token, id_generacion) => {
  const response = await fetch(`${BASE_URL}/generaciones/${id_generacion}`, {
    headers: headers(token),
  });
  if (!response.ok) return null;
  return response.json();
};

export const editarGeneracion = (token, id_generacion, data) =>
  fetch(`${BASE_URL}/generaciones/${id_generacion}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify(data),
  }).then((r) => r.json());

export const obtenerCategorias = (token, dimension) =>
  fetch(`${BASE_URL}/generaciones/categorias?dimension=${dimension}`, {
    headers: headers(token),
  }).then((r) => r.json());

// Clientes

export const obtenerClientes = (token) =>
  fetch(`${BASE_URL}/clientes`, {
    headers: headers(token),
  }).then((r) => r.json());


export const crearCliente = (token, data) =>
  fetch(`${BASE_URL}/clientes`, {
    method: "POST",
    headers: jsonHeaders(token),
    body: JSON.stringify(data),
  }).then((r) => r.json());

export const actualizarCliente = (token, id_cliente, data) =>
  fetch(`${BASE_URL}/clientes/${id_cliente}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify(data),
  }).then((r) => r.json());


export const editarComentarioCliente = (token, id_cliente, comentario) =>
  fetch(`${BASE_URL}/monitor/comentario/${id_cliente}`, {
    method: "PATCH",
    headers: jsonHeaders(token),
    body: JSON.stringify({ comentario }),
  }).then((res) => res.json());
