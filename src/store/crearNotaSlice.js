import { createSlice } from '@reduxjs/toolkit';
import { comprimirImagen } from '@/modules/notas/componentes/ImagenPrincipal.jsx';
import { htmlATextoPlano } from '@/shared/utils/textoPlano';
import { separarFechaHora, unirFechaHora } from '@/shared/utils/fechaPublicacion';

// Id estable por bloque de contenido (contenidoIds, paralelo a contenidoNota). Se usa como key
// de React: con key={index}, al insertar/borrar/mover un bloque React le pasaba el componente
// (y su estado interno: Quill, imagen, carrusel…) de otro bloque.
let contadorBloques = 0;
const nuevoIdBloque = () => `b${Date.now().toString(36)}${(contadorBloques++).toString(36)}`;

// Deja contenidoIds del mismo largo que contenidoNota (notas viejas, borradores locales anteriores).
const sincronizarIds = (state) => {
  if (!Array.isArray(state.contenidoIds)) state.contenidoIds = [];
  const ids = state.contenidoIds;
  if (ids.length > state.contenidoNota.length) ids.length = state.contenidoNota.length;
  while (ids.length < state.contenidoNota.length) ids.push(nuevoIdBloque());
};

function extraerTagImg(texto) {
  const match = texto.match(/<img[^>]*>/);
  return match ? match[0] : null;
}


// Función para convertir imágenes a Base64
export async function convertirImagenBase64(url, maxWidth = 1600) {
  try {
    url = url.replace("https://panel.serviciosd.com/img/", "https://noticiasd.com/wp-content/img/");
    if (process.env.NODE_ENV !== "production") {
      url = url.replace("https://static.noticiasd.com", "/static-img");
    }
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Error al descargar la imagen: ${response.status}`);
    }

    const blob = await response.blob();

    const base64 = await comprimirImagen(blob, 1, maxWidth); 

    return base64;

  } catch (error) {
    console.error("Error en convertirImagenBase64:", error);
    throw error;
  }
}

// id de cliente siempre number o null ("" / undefined = sin cliente)
const aIdCliente = (id) => (id === "" || id == null ? null : Number(id));

const initialState = {
  listaDeImagenesContenidoEnBase64: "", ///listo
  epigrafeImagenPpal: "", ///listo
  tituloNota: "", ///listo
  contenidoNota: [], // [[tipo, contenido, abre etiqueta, cierra etiqueta ]]
  contenidoIds: [],  // id estable de cada bloque de contenidoNota (misma posición)
  categorias: [],
  categoriasNombres: "", ///listo
  categoriasActivas: [], ///listo
  imagenPrincipal: null, ///listo
  imagenRRSS: null, ///listo
  con_distribucion: '0', /// listo
  copete: "", ///listo
  comentarios: "", /// listo
  distribucion_prioritaria: '0', /// listo
  engagement: "", /// listo
  autor: "", /// listo
  autor_cliente: "", /// listo
  es_demo: '0', /// listo
  es_home: '0', /// listo
  etiquetas: [],
  estado: "", /// listo
  id_noti: "",
  tipoContenido: "gestion",
  f_pub: "",
  url: "",
  f_vence: "",
  engagement: "",
  bajada: "",
  provincia: {
    "provincia_id": "",
    "nombre": "",
    "iso_nombre": "",
    "categoria": "",
    "centroide_lat": "",
    "centroide_lon": "",
    "iso_id": "",
    "nombre_completo": "",
    "Poblacion": ""
  },
  municipio: {
    "municipio_id": "",
    "nombre": "",
    "nombre_completo": "",
    "provincia_id": "",
    "centroide_lat": "",
    "centroide_lon": "",
    "categoria": "",
    "poblacion": ""
  },
  // porDefecto: todavía nadie eligió país. En una nota nueva se reemplaza por el país de
  // la cuenta al publicar (ver useUbicacionNota); elegir un país en el selector lo saca.
  pais: {
    "nombre": "Argentina",
    "porDefecto": true,
  },
  atachments: {
    attachment_1: null,
    attachment_2: null,
    attachment_3: null,
    attachment_4: null,
    attachment_5: null,
    attachment_6: null,
    attachment_7: null,
    attachment_8: null,
    attachment_9: null,
    attachment_10: null,
  },
  atachmentsArchivos: {
    attachment_archivo1: null,
    attachment_archivo2: null,
    attachment_archivo3: null,
  },
  attachment_video1: null,
  numeroDeAtachment: 1,
  id_att: "",
  cliente: "",      // nombre, solo para mostrar
  id_cliente: null, // lo que se envía a la API
  demo: '',
  id_nota_borrador: "",
  es_ia: '0',
  term_id: '',
  // Clave de la URL (/notas/editar/:clave) a la que pertenece esta nota en memoria:
  // id de la nota en el servidor, o "nueva-<uuid>" si todavía no tiene. Ver modules/notas/navegacionEditor.js
  claveEdicion: '',
  // Los datos de distribución (Meta, X, YouTube, Search, diferida) están en distribucionNotaSlice
};

const crearNotaSlice = createSlice({
  name: 'crearNota',
  initialState,
  reducers: {
    setCopete: (state, action) => {
      state.copete = action.payload;
    },
    setEpigrafeImagenPpal: (state, action) => {
      state.epigrafeImagenPpal = action.payload;
    },
    setTituloNota: (state, action) => {
      state.tituloNota = action.payload;
    },
    setDemo: (state, action) => {
      state.demo = action.payload;
    },

    setImagenPrincipal: (state, action) => {
      state.imagenPrincipal = action.payload;
    },
    setImagenRRSS: (state, action) => {
      state.imagenRRSS = action.payload;
    },
    setContenidoNota: (state, action) => { // aca llega [tipo, contenido]: lo agrega al final
      sincronizarIds(state);
      state.contenidoNota.push(action.payload);
      state.contenidoIds.push(nuevoIdBloque());
    },
    // Inserta un bloque en una posición: { indice, item: [tipo, contenido, …] }
    insertarContenidoEn: (state, action) => {
      sincronizarIds(state);
      const { indice, item } = action.payload;
      const posicion = Math.max(0, Math.min(indice, state.contenidoNota.length));
      state.contenidoNota.splice(posicion, 0, item);
      state.contenidoIds.splice(posicion, 0, nuevoIdBloque());
    },
    DeleteContenidoPorIndice: (state, action) => {
      sincronizarIds(state);
      state.contenidoNota.splice(action.payload, 1);
      state.contenidoIds.splice(action.payload, 1);
    },
    SubirContenidoPorIndice: (state, action) => {
      const index = action.payload;
      sincronizarIds(state);
      if (index >= 0 && index < state.contenidoNota.length - 1) {
        const temp = state.contenidoNota[index];
        state.contenidoNota[index] = state.contenidoNota[index + 1];
        state.contenidoNota[index + 1] = temp;
        const tempId = state.contenidoIds[index];
        state.contenidoIds[index] = state.contenidoIds[index + 1];
        state.contenidoIds[index + 1] = tempId;
      }
    },
    setImagenesDeCarrusel: (state, action) => {
      const indice = action.payload[0];
      const imagenes = action.payload[1];
      console.log("Imágenes del carrusel:", imagenes, "indice", indice);
      if (state.contenidoNota[indice]) {
        state.contenidoNota[indice][1] = imagenes; // Solo actualiza el array de imágenes
      }
    },
    setAttachmentToNull: (state, action) => {
      const numero = action.payload; 
      const key = `attachment_${numero}`;
      if (state.atachments.hasOwnProperty(key)) {
        state.atachments[key] = null;
      }
    },
    setAttachmentArchivoToNull: (state, action) => {
      const numero = action.payload; 
      const key = `attachment_archivo${numero}`;
      if (state.atachmentsArchivos.hasOwnProperty(key)) {
        state.atachmentsArchivos[key] = null;
      }
    },
    BajarContenidoPorIndice: (state, action) => {
      const index = action.payload;
      sincronizarIds(state);
      if (index > 0 && index < state.contenidoNota.length) {
        const temp = state.contenidoNota[index];
        state.contenidoNota[index] = state.contenidoNota[index - 1];
        state.contenidoNota[index - 1] = temp;
        const tempId = state.contenidoIds[index];
        state.contenidoIds[index] = state.contenidoIds[index - 1];
        state.contenidoIds[index - 1] = tempId;
      }
    },
    setContenidoPorIndice: (state, action) => {
      const indice = action.payload[0];
      const contenido = action.payload[1];
      state.contenidoNota[indice][1] = contenido;
      state.contenidoNota[indice][2] = action.payload[2];
      state.contenidoNota[indice][3] = action.payload[3];
      if(action.payload[4] !== undefined) {
        state.contenidoNota[indice][4] = action.payload[4];}
    },
    setEpigrafeDeImagen: (state, action) => {
      ///Recibe indice( action.payload[0] ) y epigrafe action.payload[1]
      const indice = action.payload[0];
      const epigrafe = action.payload[1];
      const tagImg = extraerTagImg(state.contenidoNota[indice][2]);
      state.contenidoNota[indice][2] = tagImg + `<span class="epigrafe">${epigrafe}</span>`;   
    },
    setCategorias: (state, action) => {
      state.categorias = action.payload;
    },
    setNotaAEditar: (state, action) => {
      console.log("action.payload en setNotaAEditar", action.payload);
      const nota = action.payload;
      state.url = nota.url;
      state.es_ia = nota.es_ia; 
      state.term_id = nota.term_id;
      state.tituloNota = nota.titulo;
      state.copete = nota.copete;
      state.comentarios = nota.comentarios;
      state.categoriasNombres = nota.categorias;
      state.engagement = nota.engagement;
      state.es_demo = nota.es_demo;
      state.es_home = nota.es_home;
      state.autor = nota.autor;
      state.autor_cliente = nota.autor_cliente;
      state.con_distribucion = nota.con_distribucion;
      state.distribucion_prioritaria = nota.distribucion_prioritaria == 'Prioritaria' ? '1' : nota.distribucion_prioritaria;
      state.estado = nota.estado;
      state.id_noti = nota.id;
      state.etiquetas = nota.etiquetas?.split(",") || [];
      state.f_vence = nota.fecha_vencimiento;
      // f_pub en el store = "YYYY-MM-DD HH:mm:ss": la fecha sale de f_pub y la hora de h_pub (si viene)
      state.f_pub = unirFechaHora(separarFechaHora(nota.f_pub).fecha, separarFechaHora(nota.h_pub).hora);
      state.autor = nota.autor;
      // Notas viejas pueden venir sin país/provincia/municipio: siempre string, nunca null
      state.pais = { nombre: nota.pais || '' };
      state.provincia = { nombre: nota.provincia || '' };
      state.municipio = { nombre: nota.municipio || '' };
      state.cliente = nota.cliente;
      state.id_cliente = aIdCliente(nota.id_cliente);
      state.engagement = nota.engagement || nota.titulo;
      // bajada (extracto) es texto plano; el copete puede traer HTML (negrita, links)
      state.bajada = nota.extracto || htmlATextoPlano(nota.copete);
      state.tipoContenido = nota.tipo_contenido;
      state.epigrafeImagenPpal = nota.epigrafe_ppal || "";
    },
    setContenidoAEditar: (state, action) => {
    sincronizarIds(state);
    state.contenidoNota = [...state.contenidoNota, ...action.payload];
    sincronizarIds(state);
    },
    setItemsEtiquetas: (state, action) => {
      state.etiquetas = action.payload;
    },
    setEsDemo: (state, action) => {
      state.es_demo = action.payload;
    },
    setNoHome: (state, action) => {
      state.es_home = action.payload;
    },
    setDistribucionProioritaria: (state, action) => {
      state.distribucion_prioritaria = action.payload;
    },
    setTipoContenido: (state, action) => {
      state.tipoContenido = action.payload;
    },
    setFechaPublicacion: (state, action) => {
      state.f_pub= action.payload;
    },
    setEngagement: (state, action) => {
      state.engagement = action.payload;
    },
    setBajada: (state, action) => {
      state.bajada = action.payload;
    },
    setIdNoti: (state, action) => {
      state.id_noti = action.payload;
    },
    setAutor: (state, action) => {
      state.autor = action.payload;
    },
    setProvincia: (state, action) => {
      state.provincia = action.payload;
    },
    setMunicipio: (state, action) => {
      state.municipio = action.payload;
    },
    setPais: (state, action) => {
      state.pais = action.payload;
    },
    setComentario: (state, action) => {
      state.comentarios = action.payload;
    },
    ///ejemplo dispatch(setAtachment({ key, value }));
    setAtachment: (state, action) => {
      console.log("action.payload", action.payload);
      const { key, value } = action.payload; // Extraer valores del payload
      if (state.atachments.hasOwnProperty(key)) {
        state.atachments[key] = value; // Actualizar el attachment correspondiente
      }
    },
    setAttachmentArchivo: (state, action) => {
      const { key, value } = action.payload; // Extraer valores del payload
      if (state.atachmentsArchivos.hasOwnProperty(key)) {
        state.atachmentsArchivos[key] = value; // Actualizar el attachment correspondiente
      }
    },
    setNumeroDeAtachment: (state, action) => {
      state.numeroDeAtachment = action.payload
    },

    setSelectedOptionDistribucion: (state, action) => {
      state.con_distribucion = action.payload;
    },


    setIdAtt: (state, action) => {
      state.id_att = action.payload
    },
    setUrl: (state, action) => {
      state.url = action.payload;
    },

    setCategoriasActivasEnStore: (state, action) => {
      state.categoriasActivas = action.payload;
    },
    setContenidoDeNotaDeIa: (state, action) => {
    state.contenidoNota = [
      ['parrafo', action.payload]
      ];
    state.contenidoIds = [nuevoIdBloque()];
    },
    // payload: { nombre, id } — o null/undefined para "sin cliente"
    setClienteNota: (state,action) => {
      state.cliente = action.payload?.nombre || "";
      state.id_cliente = aIdCliente(action.payload?.id);
    },

    setCambiarEstadoActual: (state,action) => {
      // Deshacer/rehacer y restaurar borradores: un borrador viejo puede no traer contenidoIds
      const nuevo = {
        ...action.payload,
        contenidoNota: action.payload.contenidoNota || [],
        contenidoIds: [...(action.payload.contenidoIds || [])],
      };
      sincronizarIds(nuevo);
      return nuevo;
    },
    setClaveEdicion: (state, action) => {
      state.claveEdicion = action.payload;
    },

    resetCrearNota: () => initialState,
  }
});

export const {
  setTituloNota,setContenidoDeNotaDeIa,setCambiarEstadoActual, setAttachmentArchivo,setAttachmentArchivoToNull, setClienteNota, setContenidoNota,DeleteContenidoPorIndice, setContenidoPorIndice,setFechaPublicacion, setAttachmentToNull,
  SubirContenidoPorIndice, BajarContenidoPorIndice, setCategorias, setImagenPrincipal, setImagenRRSS, setImagenesDeCarrusel, setUrl,
  setCopete, setNotaAEditar, setContenidoAEditar, setItemsEtiquetas, setEsDemo, setNoHome, setCategoriasActivasEnStore,
  setDistribucionProioritaria, setTipoContenido,setBajada, setEngagement, setComentario, setSelectedOptionDistribucion,
  setAutor, setMunicipio,setEpigrafeImagenPpal,setDemo, setMunicipios,setIdNoti, setProvincia,setPais, setIdAtt,setProvincias, resetCrearNota, setEpigrafeDeImagen,setAtachment,  setClaveEdicion, insertarContenidoEn,
} = crearNotaSlice.actions;

export default crearNotaSlice.reducer;