import React from 'react';
import { Spinner } from 'react-bootstrap';

/**
 * Estado vacío de una sección o card ("todavía no hay datos"), con ícono, título y una línea
 * que explique qué va a aparecer ahí. Con `cargando` muestra solo un spinner, para no anunciar
 * "sin datos" mientras la API todavía no respondió.
 */
const EstadoVacio = ({ icono = 'bi-inbox', titulo, children, cargando = false, compacto = true }) => (
    <div className={`nd-empty${compacto ? ' nd-empty--compact' : ''}`} role="status">
        {cargando ? (
            <>
                <Spinner animation="border" size="sm" aria-hidden="true" />
                <span className="visually-hidden">Cargando…</span>
            </>
        ) : (
            <>
                <span className="nd-empty__badge" aria-hidden="true">
                    <i className={`bi ${icono}`} />
                </span>
                {titulo && <p className="nd-empty__title">{titulo}</p>}
                {children && <p className="nd-empty__text">{children}</p>}
            </>
        )}
    </div>
);

export default EstadoVacio;
