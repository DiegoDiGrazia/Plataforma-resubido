import React, { useCallback, useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { useSelector, useDispatch } from 'react-redux';
import { setContenidoPorIndice } from '@/store/crearNotaSlice';
import { toastError, toastExito } from '@/shared/utils/toastify/toastify.jsx';
import BotoneraContenido from './BotoneraContenido';
import { embebidoDesdeUrl, esLink } from './embebidoDesdeUrl';

const loadEmbedScripts = () => {
  // Cargar y procesar el script de Instagram
  if (!window.instgrm) {
    const instagramScript = document.createElement('script');
    instagramScript.src = 'https://www.instagram.com/embed.js';
    instagramScript.async = true;
    instagramScript.onload = () => {
      if (window.instgrm) {
        window.instgrm.Embeds.process();
      }
    };
    document.body.appendChild(instagramScript);
  } else {
    window.instgrm.Embeds.process();
  }

  // Cargar y procesar el script de Twitter
  if (!window.twttr) {
    const twitterScript = document.createElement('script');
    twitterScript.src = 'https://platform.twitter.com/widgets.js';
    twitterScript.async = true;
    twitterScript.onload = () => {
      if (window.twttr && window.twttr.widgets) {
        window.twttr.widgets.load();
      }
    };
    document.body.appendChild(twitterScript);
  } else {
    if (window.twttr && window.twttr.widgets) {
      window.twttr.widgets.load();
    }
  }
};

/**
 * Bloque "Embebido": acepta el código de inserción de la red social o directamente el link
 * del posteo; con el link se arma el código.
 */
const Embebido = ({ indice }) => {
  const dispatch = useDispatch();
  const [texto, setTexto] = useState('');

  // Obtener el embebido desde Redux con validación
  const embebido = useSelector((state) => state.crearNota.contenidoNota[indice]?.[1]);

  const guardarEmbebido = useCallback(
    (html) => dispatch(setContenidoPorIndice([indice, html, "", ""])),
    [dispatch, indice]
  );

  const convertirLink = useCallback(
    (link) => {
      const { html, error } = embebidoDesdeUrl(link);
      if (html) {
        guardarEmbebido(html);
        setTexto('');
        toastExito('Embebido fue creado exitosamente!');
      } else {
        toastError(error);
      }
    },
    [guardarEmbebido]
  );

  const handleInputChange = (e) => {
    const valor = e.target.value;
    if (valor.trim().startsWith('<')) {
      guardarEmbebido(valor);
      setTexto('');
    } else {
      setTexto(valor);
    }
  };

  const handlePaste = (e) => {
    const pegado = e.clipboardData.getData('text');
    if (esLink(pegado)) {
      e.preventDefault();
      convertirLink(pegado);
    }
  };

  // Botón "Insertar" o Enter
  const confirmar = () => {
    if (esLink(texto)) convertirLink(texto);
    else toastError('Pegá el link del posteo o el código de inserción.');
  };

  const handleKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    confirmar();
  };

  useEffect(() => {
    if (embebido) loadEmbedScripts(); 
  }, [embebido]);

  return (
    <span className="spanContainer">
      <div className="notaBloque__embebidoFila">
        <BotoneraContenido indice={indice} />
        {!embebido && (
          <div className="notaBloque__embebidoCarga">
            <Form.Control
              type="text"
              inputMode="url"
              value={texto}
              onChange={handleInputChange}
              onPaste={handlePaste}
              onKeyDown={handleKeyDown}
              placeholder="Link del posteo o código de inserción"
              aria-label="Link del posteo o código de inserción"
            />
            <Button variant="primary" onClick={confirmar} disabled={!texto.trim()}>
              Insertar
            </Button>
          </div>
        )}
      </div>

      <div className="centradoContenido align-item-center">
        {embebido && (
            <div className="notaBloque__embebido" dangerouslySetInnerHTML={{ __html: embebido }}></div>
        )}
      </div>
    </span>
  );
};

export default Embebido;
