import React, { useEffect, useRef } from 'react';
import { cargarGoogleIdentity, inicializarGoogle, googleHabilitado } from './googleIdentity.js';

// Ancho máximo que acepta el botón de Google (renderButton, en px).
const ANCHO_MAX_BOTON = 400;

/**
 * Botón "Continuar con Google" + One Tap. Google entrega un credential (ID token) que se le
 * pasa a onCredential tal cual: lo valida el backend (POST /auth/google).
 * El botón es obligatorio: si el usuario descarta el One Tap, Google lo deja de mostrar un tiempo.
 */
const BotonGoogle = ({ onCredential, mostrarOneTap = true, className = 'containerFormulario__google' }) => {
    const contenedorRef = useRef(null);
    const onCredentialRef = useRef(onCredential);
    onCredentialRef.current = onCredential;

    useEffect(() => {
        if (!googleHabilitado) return undefined;
        let montado = true;
        let googleId = null;

        cargarGoogleIdentity()
            .then((id) => {
                if (!montado || !contenedorRef.current) return;
                googleId = id;
                inicializarGoogle(id, (credential) => onCredentialRef.current?.(credential));
                id.renderButton(contenedorRef.current, {
                    theme: 'outline',
                    size: 'large',
                    text: 'continue_with',
                    shape: 'rectangular',
                    locale: 'es',
                    width: Math.min(ANCHO_MAX_BOTON, contenedorRef.current.offsetWidth || ANCHO_MAX_BOTON),
                });
                if (mostrarOneTap) id.prompt();
            })
            .catch((error) => console.error(error));

        return () => {
            montado = false;
            googleId?.cancel(); // cierra el One Tap si quedó abierto al salir del login
        };
    }, [mostrarOneTap]);

    if (!googleHabilitado) return null;
    return <div ref={contenedorRef} className={className} />;
};

export default BotonGoogle;
