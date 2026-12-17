import React, { useRef, useState } from 'react';
import { Button, Form, Modal } from 'react-bootstrap';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { autenticar, autenticarConGoogle, cerrarSesion, limpiarSesionLocal, mensajeDeErrorLogin } from './sesion.js';
import BotonGoogle from './BotonGoogle';
import { googleHabilitado } from './googleIdentity.js';
import { useCuentaRegresiva, formatearCuentaRegresiva } from '@/shared/hooks/useCuentaRegresiva.js';
import './ReloginModal.css';

/**
 * Sesión vencida mientras el usuario trabajaba: vuelve a entrar con la MISMA cuenta (email fijo,
 * clave o Google) y sigue donde estaba. Para cambiar de usuario, "Ir al login".
 * onLoginExitoso(sesion) = reloguear de useSessionManager: valida que sea el mismo usuario
 * (si no, tira un error con mensaje) y renueva solo el token.
 */
const ReloginModal = ({ onLoginExitoso }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const emailGuardado = useSelector((state) => state.formulario.email);
  const usuario = useSelector((state) => state.formulario.usuario);
  const token = useSelector((state) => state.formulario.token);
  const email = emailGuardado || usuario?.email || '';

  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [segundosBloqueo, setSegundosBloqueo] = useCuentaRegresiva();
  const passwordRef = useRef(null);

  const reingresar = async (obtenerSesion) => {
    setError('');
    setCargando(true);
    try {
      const sesion = await obtenerSesion();
      await onLoginExitoso(sesion);
    } catch (err) {
      if (err.status === 403) {
        limpiarSesionLocal(dispatch);
        navigate('/cambiar-clave', { state: { email, debeCambiar: true } });
        return;
      }
      if (err.status === 429 && err.retryAfter) {
        setSegundosBloqueo(err.retryAfter);
      }
      console.error('Error al intentar reloguear:', err);
      setError(mensajeDeErrorLogin(err));
    } finally {
      setCargando(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (cargando || segundosBloqueo > 0) return;
    reingresar(() => autenticar(email, password));
  };

  const handleGoogle = (credential) => {
    if (cargando) return;
    reingresar(() => autenticarConGoogle(credential));
  };

  const irAlLogin = () => cerrarSesion({ dispatch, navigate, token });

  const textoBoton = cargando
    ? 'Ingresando...'
    : segundosBloqueo > 0
      ? `Probá de nuevo en ${formatearCuentaRegresiva(segundosBloqueo)}`
      : 'Volver a la sesión';

  return (
    <Modal
      show
      centered
      backdrop="static"
      keyboard={false}
      onEntered={() => passwordRef.current?.focus()}
      className="reloginModal"
      backdropClassName="reloginModal__backdrop"
      aria-labelledby="relogin-titulo"
    >
      <Modal.Header className="reloginModal__header">
        <Modal.Title id="relogin-titulo" as="h4" className="reloginModal__titulo">Tu sesión expiró</Modal.Title>
      </Modal.Header>

      <Modal.Body className="reloginModal__cuerpo">
        <p className="reloginModal__texto">
          Volvé a ingresar para seguir donde estabas. No se pierde lo que estabas haciendo.
        </p>

        <Form onSubmit={handleSubmit}>
          {error && (
            <div className="reloginModal__error" role="alert">{error}</div>
          )}

          <Form.Group className="mb-3" controlId="relogin-email">
            <Form.Label>Email</Form.Label>
            <Form.Control type="email" value={email} readOnly autoComplete="username" />
          </Form.Group>

          <Form.Group className="mb-3" controlId="relogin-password">
            <Form.Label>Contraseña</Form.Label>
            <Form.Control
              ref={passwordRef}
              type="password"
              placeholder="Ingresá tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Form.Group>

          <Button type="submit" variant="primary" className="w-100" disabled={cargando || segundosBloqueo > 0}>
            {cargando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
            {textoBoton}
          </Button>
        </Form>

        {googleHabilitado && (
          <>
            <div className="reloginModal__separador" aria-hidden="true">o</div>
            <BotonGoogle onCredential={handleGoogle} mostrarOneTap={false} className="reloginModal__google" />
          </>
        )}

        <Button variant="link" className="reloginModal__salir" onClick={irAlLogin}>
          Ir al login
        </Button>
      </Modal.Body>
    </Modal>
  );
};

export default ReloginModal;
