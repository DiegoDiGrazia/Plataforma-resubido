import { login, loginGoogle, logout } from '@/api/authApi.js';
import { desactivarAutoSelectGoogle } from './googleIdentity.js';
import { persistor } from '@/store/store.js';
import { updateEmail, updateToken, updateExpiresAt, updateCliente, updateIdCliente, updateEsEditor, updateUsuario } from '@/store/formularioSlice';

// /auth/login devuelve {token, expires_at, usuario} (expires_at en UTC; el token es un texto
// opaco: no se valida su largo ni su formato), con usuario =
// {id, email, nombre, perfil, cliente, id_cliente, id_pais, celular_reporte}.
// id_cliente queda como number (o null si el usuario es editor, sin cliente).
const normalizarUsuario = (usuario) => ({
    ...usuario,
    cliente: usuario.cliente || '',
    id_cliente: usuario.id_cliente ?? null,
});

// Hace el login. Si falla, tira el error de authApi (con status, message y retryAfter)
// para que la pantalla decida que mostrar.
export const autenticar = async (email, clave) => {
    const { token, expires_at, usuario } = await login(email, clave);
    return { token, expiresAt: aMilisegundos(expires_at), usuario: normalizarUsuario(usuario) };
};

// Login con Google: mismo formato de sesión que autenticar. Sin 403 (no exige cambiar la clave)
// ni 429; los errores (401) traen el mensaje para mostrar en err.message.
export const autenticarConGoogle = async (credential) => {
    const { token, expires_at, usuario } = await loginGoogle(credential);
    return { token, expiresAt: aMilisegundos(expires_at), usuario: normalizarUsuario(usuario) };
};

// expires_at viene en UTC ("2026-12-04T18:00:00Z"). Si llegara sin zona horaria se toma como UTC
// (sin la Z, el navegador la leería como hora local).
const aMilisegundos = (expiresAt) => {
    if (!expiresAt) return null;
    const texto = String(expiresAt);
    const conZona = /(Z|[+-]\d{2}:?\d{2})$/.test(texto) ? texto : `${texto}Z`;
    const ms = new Date(conZona).getTime();
    return Number.isNaN(ms) ? null : ms;
};

// La sesión se valida en el front con expiresAt, sin llamar al backend. Sin token o sin
// vencimiento conocido (sesiones guardadas antes de este cambio) cuenta como vencida.
export const sesionVencida = ({ token, expiresAt }) =>
    !token || !expiresAt || Date.now() >= expiresAt;

export const guardarSesion = (dispatch, email, { token, expiresAt, usuario }) => {
    dispatch(updateEmail(email.trim().toLowerCase()));
    dispatch(updateToken(token));
    dispatch(updateExpiresAt(expiresAt));
    dispatch(updateUsuario(usuario));
    dispatch(updateCliente(usuario.cliente));
    dispatch(updateIdCliente(usuario.id_cliente));
    dispatch(updateEsEditor(!usuario.cliente));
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
