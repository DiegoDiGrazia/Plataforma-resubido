import React, { useEffect, useRef, useState } from 'react';

/**
 * Iframe de tamaño fijo (formato de banner / historia) que se achica para entrar en el ancho
 * disponible sin scroll: el iframe se dibuja a tamaño real y se escala con transform.
 * Nunca se agranda por encima de `anchoMax` (por defecto, el tamaño real).
 */
const BannerEscalado = ({ src, ancho, alto, anchoMax = ancho, etiqueta, className = '', claseIframe = '' }) => {
    const contenedorRef = useRef(null);
    const [escala, setEscala] = useState(anchoMax / ancho);

    useEffect(() => {
        const el = contenedorRef.current;
        if (!el) return undefined;
        const medir = () => {
            const disponible = el.clientWidth;
            if (disponible > 0) setEscala(Math.min(disponible, anchoMax) / ancho);
        };
        medir();
        const observador = new ResizeObserver(medir);
        observador.observe(el);
        return () => observador.disconnect();
    }, [ancho, anchoMax]);

    // Dimensiones del formato (dato, no estilo): el CSS las usa vía custom properties
    const medidas = {
        '--banner-ancho': `${ancho}px`,
        '--banner-alto': `${alto}px`,
        '--banner-ancho-max': `${anchoMax}px`,
        '--banner-escala': escala,
    };

    return (
        <figure className={`nd-banner-escalado ${className}`} style={medidas}>
            {etiqueta && <figcaption className="nd-banner-escalado__etiqueta">{etiqueta}</figcaption>}
            <div ref={contenedorRef} className="nd-banner-escalado__marco">
                <iframe
                    src={src}
                    title={etiqueta || 'Vista previa del creativo'}
                    className={`nd-banner-escalado__iframe ${claseIframe}`}
                    scrolling="no"
                />
            </div>
        </figure>
    );
};

export default BannerEscalado;
