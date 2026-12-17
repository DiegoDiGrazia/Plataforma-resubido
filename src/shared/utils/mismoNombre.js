// Minúsculas, sin tildes y sin espacios en los extremos
const normalizar = (texto) =>
    String(texto).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * true si los dos nombres de lugar (país, provincia, municipio) son el mismo, sin importar
 * mayúsculas, tildes ni espacios de los extremos. Un nombre vacío nunca coincide.
 */
export const mismoNombre = (a, b) => !!a && !!b && normalizar(a) === normalizar(b);
