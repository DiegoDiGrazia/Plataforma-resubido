export async function traerDatosLocalmente(nombreCliente) {
    try {
        const res = await fetch('/mocksData/datosPorCliente2.json');
        const data = await res.json();
        const encontrado = data.clientes.find(c => c.nombre === nombreCliente);
        return encontrado || null;
    } catch (err) {
        console.error('Error al leer clientes.json:', err);
        return null;
    }
}


/**
 * Mock de una nota (public/mocksData/datosPorId.json). Cada sección es opcional y,
 * si está, reemplaza a la API con el MISMO formato que devuelve la API:
 *   nota      → campos de GET /noticias/:id (titulo, imagen, f_pub, categorias…), se mezclan sobre la real
 *   metricas  → GET /noticias/:id/metricas (array por mes: f_dato, i_facebook_impressions…)
 *   medios    → GET /sitios/top (array: sitio, impresiones)
 *   porPais   → { "<pais_id>": { metricas, medios } } para el filtro de país; si no hay
 *               entrada para el país elegido se usa el mock general.
 */
export async function traerDatosDeNota(id_noti) {
    try {
        const res = await fetch('/mocksData/datosPorId.json?v=' + Date.now());
        if (!res.ok) return null;
        const data = await res.json();
        const encontrado = data.ids.find(c => String(c.id_noti) === String(id_noti));
        return encontrado || null;
    } catch (err) {
        console.error('Error al leer datosPorId.json:', err);
        return null;
    }
}

/** Secciones del mock que aplican con el filtro de país actual. */
export function mockSegunPais(mockNota, pais_id) {
    if (!mockNota) return null;
    const delPais = pais_id != null ? mockNota.porPais?.[pais_id] : null;
    return {
        metricas: delPais?.metricas ?? mockNota.metricas ?? null,
        medios: delPais?.medios ?? mockNota.medios ?? null,
    };
}
