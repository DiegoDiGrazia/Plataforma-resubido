import { login, loginGoogle, logout } from '@/api/authApi.js';
import { desactivarAutoSelectGoogle } from './googleIdentity.js';
import { persistor } from '@/store/store.js';
import { updateEmail, updateToken, updateExpiresAt, updateCliente, updateIdCliente, updateEsEditor, updateUsuario } from '@/store/formularioSlice';

const normalizarUsuario = (usuario) => ({
    ...usuario,
    cliente: usuario.cliente || '',
    id_cliente: usuario.id_cliente ?? null,
});

export const normalizarEmail = (email) => String(email || '').trim().toLowerCase();

const errorMostrable = (mensaje) => Object.assign(new Error(mensaje), { mostrable: true });

// expires_at viene en UTC ("2026-12-04T18:00:00Z"). Si llegara sin zona horaria se toma como UTC
// (sin la Z, el navegador la leería como hora local).
const aMilisegundos = (fecha) => {
    if (!fecha) return null;
    const texto = String(fecha);
    const conZona = /(Z|[+-]\d{2}:?\d{2})$/.test(texto) ? texto : `${texto}Z`;
    const ms = new Date(conZona).getTime();
    return Number.isNaN(ms) ? null : ms;
};

// Vencimiento en la hora de ESTA compu. expires_at es hora del servidor: si el reloj local está
// adelantado o atrasado, compararlo directo con Date.now() da la sesión por vencida al entrar (y
// el login rebota en bucle). Se usa lo que dura el token: expires_in (segundos) si el backend lo
// manda, o expires_at − hora del servidor (header Date). Sin ninguno de los dos, expires_at tal cual.
const calcularVencimiento = ({ expires_at, expires_in, fecha_servidor }) => {
    const ahora = Date.now();
    const segundos = Number(expires_in);
    if (expires_in != null && Number.isFinite(segundos) && segundos > 0) return ahora + segundos * 1000;

    const vence = aMilisegundos(expires_at);
    if (vence == null) return null;
    const horaServidor = fecha_servidor ? new Date(fecha_servidor).getTime() : NaN;
    return Number.isNaN(horaServidor) ? vence : ahora + (vence - horaServidor);
};

// Arma la sesión a partir de la respuesta de /auth/login o /auth/google. Sin vencimiento válido
// el login "funcionaría" pero el layout la tomaría por vencida y volvería al login en bucle:
// mejor cortar acá con un error claro.
const armarSesion = (respuesta) => {
    const expiresAt = calcularVencimiento(respuesta);
    if (!respuesta?.token || expiresAt == null || expiresAt <= Date.now()) {
        throw errorMostrable('El servidor no devolvió una sesión válida. Probá de nuevo o avisá a soporte.');
    }
    return { token: respuesta.token, expiresAt, usuario: normalizarUsuario(respuesta.usuario || {}) };
};

// Hace el login. Si falla, tira el error de authApi (con status, message y retryAfter)
// para que la pantalla decida que mostrar.
export const autenticar = async (email, clave) => armarSesion(await login(normalizarEmail(email), clave));

// Login con Google: mismo formato de sesión que autenticar. Sin 403 (no exige cambiar la clave)
// ni 429; los errores (401) traen el mensaje para mostrar en err.message.
export const autenticarConGoogle = async (credential) => armarSesion(await loginGoogle(credential));

// Mensaje para el usuario: el del backend (o de la sesión) si lo hay; si no, fue la conexión.
export const mensajeDeErrorLogin = (err) =>
    err?.status || err?.mostrable ? err.message : 'No se pudo conectar con el servidor. Probá de nuevo.';

export const sesionVencida = ({ token, expiresAt }) =>
    !token || !expiresAt || Date.now() >= expiresAt;

export const guardarSesion = (dispatch, email, { token, expiresAt, usuario }) => {
    dispatch(updateEmail(normalizarEmail(email)));
    dispatch(updateToken(token));
    dispatch(updateExpiresAt(expiresAt));
    dispatch(updateUsuario(usuario));
    dispatch(updateCliente(usuario.cliente));
    dispatch(updateIdCliente(usuario.id_cliente));
    dispatch(updateEsEditor(!usuario.cliente));
};

// Relogin (ReloginModal): mismo usuario, solo cambia el token. No se tocan cliente / id_cliente
// (el editor puede tener elegido otro cliente en SelectorCliente) ni el resto del estado.
export const renovarSesion = (dispatch, { token, expiresAt }) => {
    dispatch(updateToken(token));
    dispatch(updateExpiresAt(expiresAt));
};

export const rutaInicial = (usuario) => (usuario.cliente ? '/dashboard' : '/notasEditorial');

export const limpiarSesionLocal = (dispatch) => {
    dispatch({ type: "sesion/cerrar" });
    persistor.purge();
};

export const cerrarSesion = ({ dispatch, navigate, token }) => {
    logout(token);
    desactivarAutoSelectGoogle();
    limpiarSesionLocal(dispatch);

    const canal = new BroadcastChannel('sesion_plataforma');
    canal.postMessage({ type: 'SESION_CERRADA' });
    canal.close();

    navigate('/', { replace: true });
};
