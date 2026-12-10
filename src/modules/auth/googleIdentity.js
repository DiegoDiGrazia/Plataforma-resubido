// Login con Google (Google Identity Services, script oficial, sin dependencias).
// El Client ID es público: es el mismo valor que GOOGLE_CLIENT_ID del backend (services).
// Si no coinciden, POST /auth/google rechaza todas las credenciales con 401.
// TODO: reemplazar por el Client ID real de Google Cloud Console cuando esté.
export const GOOGLE_CLIENT_ID = 'PENDIENTE.apps.googleusercontent.com';

// Mientras el Client ID sea el de ejemplo no se muestra nada de Google en el login.
export const googleHabilitado = !GOOGLE_CLIENT_ID.startsWith('PENDIENTE');

const URL_SCRIPT = 'https://accounts.google.com/gsi/client';
let cargaScript = null;

// Carga el script una sola vez (las siguientes llamadas reusan la misma promesa).
export const cargarGoogleIdentity = () => {
    if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
    if (!cargaScript) {
        cargaScript = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = URL_SCRIPT;
            script.async = true;
            script.defer = true;
            script.onload = () => resolve(window.google.accounts.id);
            script.onerror = () => {
                cargaScript = null;
                reject(new Error('No se pudo cargar el login de Google'));
            };
            document.head.appendChild(script);
        });
    }
    return cargaScript;
};

// initialize se llama una sola vez por página; el callback real lo cambia cada montaje.
let alRecibirCredencial = null;
let inicializado = false;

export const inicializarGoogle = (googleId, onCredential) => {
    alRecibirCredencial = onCredential;
    if (inicializado) return;
    googleId.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: ({ credential }) => alRecibirCredencial?.(credential),
        use_fedcm_for_prompt: true, // One Tap con FedCM (Chrome dejó las cookies de terceros)
        cancel_on_tap_outside: false,
        // Sin auto_select a propósito: siempre hace falta un click para entrar.
    });
    inicializado = true;
};

// Al cerrar sesión: que el One Tap no vuelva a ofrecer la cuenta apenas sale.
export const desactivarAutoSelectGoogle = () => {
    window.google?.accounts?.id?.disableAutoSelect();
};
