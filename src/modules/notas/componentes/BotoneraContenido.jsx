import React, { useContext } from 'react';
import 'cropperjs/dist/cropper.css';
import { useSelector } from 'react-redux';
import { useDispatch } from 'react-redux';
import { BajarContenidoPorIndice, setAttachmentArchivoToNull, setAttachmentToNull, SubirContenidoPorIndice } from '@/store/crearNotaSlice';
import { DeleteContenidoPorIndice } from '@/store/crearNotaSlice';
import { ArchivoContext } from '@/shared/context/archivoContext';

const  BotoneraContenido= ({indice, tipo, cantidad}) => {
    const dispatch = useDispatch();
    const { setArchivo } = useContext(ArchivoContext);
    const contenidoNota = useSelector((state) => state.crearNota.contenidoNota[indice]);
    const tieneAtachment = contenidoNota && contenidoNota[4] ? contenidoNota[4] : false;


    const eliminarContenido = (indice) =>{
      if(tieneAtachment && tipo == 'imagen'){
        dispatch(setAttachmentToNull(tieneAtachment))
      }
      if(tieneAtachment && tipo == 'archivoPDF'){
        dispatch(setAttachmentArchivoToNull(tieneAtachment))
      }
      if(tieneAtachment && tipo == 'carrusel'){
        for (let i = 0; i < cantidad; i++) {
          dispatch(setAttachmentToNull(tieneAtachment + i));
        }

      }
      if (tipo === 'video') {
        // El MP4 vive en ArchivoContext: si no se limpia, se sigue mandando al publicar
        setArchivo(null);
      }
      dispatch(DeleteContenidoPorIndice(indice))
    }  

    const SubirUnaPosicionContenido = (indice) =>{
      dispatch(SubirContenidoPorIndice(indice))
    }   

    const BajarUnaPosicionContenido = (indice) =>{
      dispatch(BajarContenidoPorIndice(indice))
    }   



    return (

      <span className="botoneraContenido">
            <button type="button" onClick={() => eliminarContenido(indice)} className="nd-icon-btn nd-icon-btn--danger" title="Eliminar bloque" aria-label="Eliminar bloque">
              <i className="bi bi-trash" aria-hidden="true"></i>
            </button>
            <button type="button" onClick={() => SubirUnaPosicionContenido(indice)} className="nd-icon-btn" title="Bajar bloque" aria-label="Bajar bloque">
              <i className="bi bi-arrow-down-short" aria-hidden="true"></i>
            </button>
            <button type="button" onClick={() => BajarUnaPosicionContenido(indice)} className="nd-icon-btn" title="Subir bloque" aria-label="Subir bloque">
              <i className="bi bi-arrow-up-short" aria-hidden="true"></i>
            </button>
      </span>
    );
  };
export default BotoneraContenido;
