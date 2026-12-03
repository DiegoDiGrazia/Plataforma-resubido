import { useEffect, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { obtenerPaginas } from '@/api/paginasApi.js';
import { useNavigate } from 'react-router-dom';
import { guardarSesion, limpiarSesionLocal, sesionVencida } from '@/modules/auth/sesion.js';
import { EVENTO_SESION_EXPIRADA } from '@/shared/utils/interceptor401.js';

import {
    updateToken,
    updateExpiresAt,
    updatePaginasDelUsuario
} from '@/store/formularioSlice';

// setTimeout no acepta más de ~24,8 días; si el vencimiento queda más lejos se reprograma.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/**
 * Sesión de las pantallas con sidebar. No consulta al backend: el vencimiento sale del
 * expires_at del login (formulario.expiresAt).
 * - Al abrir la app con el token ya vencido → se limpia la sesión y va al login.
 * - Si vence con la app abierta → ReloginModal, para seguir donde estaba.
 * - Token invalidado antes de tiempo (cambio de clave, logout en otro lado) → lo detecta el
 *   primer 401 de services o "Token Invalido" del PHP, que también abren el modal.
 * - Pestañas sincronizadas por el BroadcastChannel 'sesion_plataforma'.
 */
export const useSessionManager = () => {
  const [mostrarModal, setMostrarModal] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const store = useStore();

  const tokenActual = useSelector((state) => state.formulario.token);
  const expiresAt = useSelector((state) => state.formulario.expiresAt);

  // Al abrir la app (o recargar) con la sesión vencida: directo al login
  const [vencidaAlEntrar] = useState(() => sesionVencida(store.getState().formulario));
  useEffect(() => {
    if (!vencidaAlEntrar) return;
    limpiarSesionLocal(dispatch);
    navigate('/', { replace: true });
  }, [vencidaAlEntrar, dispatch, navigate]);

  useEffect(() => {
    if (vencidaAlEntrar) return undefined;
    let isMounted = true;
    let temporizador = null;
    const channel = new BroadcastChannel('sesion_plataforma');

    const marcarSesionExpirada = () => {
      if (!isMounted) return;
      setMostrarModal(true);
      channel.postMessage({ type: 'SESION_EXPIRADA' });
    };

    // Temporizador hasta el vencimiento. Si la compu estuvo suspendida el timer se atrasa:
    // por eso también se revisa al volver a la pestaña (sin request, solo compara la hora).
    const programarVencimiento = () => {
      clearTimeout(temporizador);
      if (!tokenActual || !expiresAt) return;
      const restante = expiresAt - Date.now();
      if (restante <= 0) {
        marcarSesionExpirada();
        return;
      }
      temporizador = setTimeout(programarVencimiento, Math.min(restante, MAX_TIMEOUT_MS));
    };

    const alVolverALaPestania = () => {
      if (document.visibilityState === 'visible') programarVencimiento();
    };

    channel.onmessage = (event) => {
      if (event.data.type === 'SESION_EXPIRADA') {
        setMostrarModal(true);
      } else if (event.data.type === 'SESION_RESTAURADA') {
        setMostrarModal(false);
        dispatch(updateToken(event.data.token));
        dispatch(updateExpiresAt(event.data.expiresAt ?? null));
      } else if (event.data.type === 'SESION_CERRADA') {
        setMostrarModal(false);
        limpiarSesionLocal(dispatch);
        navigate('/', { replace: true });
      }
    };

    window.addEventListener(EVENTO_SESION_EXPIRADA, marcarSesionExpirada);
    document.addEventListener('visibilitychange', alVolverALaPestania);
    programarVencimiento();

    return () => {
      isMounted = false;
      clearTimeout(temporizador);
      window.removeEventListener(EVENTO_SESION_EXPIRADA, marcarSesionExpirada);
      document.removeEventListener('visibilitychange', alVolverALaPestania);
      channel.close();
    };
  }, [dispatch, navigate, tokenActual, expiresAt, vencidaAlEntrar]);

  const reloguear = async (email, sesion) => {
    setMostrarModal(false);
    guardarSesion(dispatch, email, sesion);

    try {
        const paginas = await obtenerPaginas(sesion.token, sesion.usuario.perfil);
        dispatch(updatePaginasDelUsuario(paginas));
    } catch (error) {
        console.error("Error al recuperar las páginas tras el relogin:", error);
    }

    const channel = new BroadcastChannel('sesion_plataforma');
    channel.postMessage({ type: 'SESION_RESTAURADA', token: sesion.token, expiresAt: sesion.expiresAt });
    channel.close();
  };

  return { mostrarModal, reloguear, vencidaAlEntrar };
};
