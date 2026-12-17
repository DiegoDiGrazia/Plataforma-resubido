import React, { useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import useUbicacionNota from './useUbicacionNota';
import { clickearEnPublicarNota } from '@/shared/utils/publicarNotaHelper';
import { actualizarDistribucionGeneracion } from '@/api/apis';
import { toastExito, toastError } from '@/shared/utils/toastify/toastify.jsx';
import { armarPayloadDistribucion } from '@/shared/utils/distribucionGeneracion';
import { generarGastosDePlan } from '@/shared/utils/gastosPlan';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { ArchivoContext } from '@/shared/context/archivoContext';
import  store  from '@/store/store'; // o la ruta que tengas definida
import BotonModalIframes from './BotonModalframes';
import { cerrarBorrador } from '@/modules/notas/navegacionEditor';


const BotonPublicarNota = ({ status, isLoading, setIsLoading }) => {
    const [showModal, setShowModal] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const { archivo } = useContext(ArchivoContext); // video es tipo File
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [idNotaPublicada, setIdNotaPublicada] = useState(null);
    

    const navigate = useNavigate();

    // Obtener los datos necesarios desde el estado global
    const es_editor = useSelector((state) => state.formulario.es_editor);
    const TOKEN = useSelector((state) => state.formulario.token);
    const titulo = useSelector((state) => state.crearNota.tituloNota);
    const contenidoNota = useSelector((state) => state.crearNota.contenidoNota);
    const categoriasActivas = useSelector((state) => state.crearNota.categoriasActivas);
    const notaCargada = useSelector((state) => state.crearNota);
    const datosUsuario = useSelector((state) => state.formulario.usuario);
    const image = useSelector((state) => state.crearNota.imagenPrincipal);
    const imagefeed = useSelector((state) => state.crearNota.imagenRRSS);
    const comentario = useSelector((state) => state.crearNota.comentarios);
    const selectedOptionDistribucion = useSelector((state) => state.crearNota.con_distribucion);
    const isCheckedDistribucionPrioritaria = useSelector((state) => state.crearNota.distribucion_prioritaria);
    const isCheckedDemo = useSelector((state) => state.crearNota.es_demo);
    const isCheckedNoHome = useSelector((state) => state.crearNota.es_home);
    const tipoContenido = useSelector((state) => state.crearNota.tipoContenido);
    const fechaPublicacion = useSelector((state) => state.crearNota.f_pub);
    const fecha = useSelector((state) => state.crearNota.f_vence);
    const itemsEtiquetas = useSelector((state) => state.crearNota.etiquetas);
    const engagementText = useSelector((state) => state.crearNota.engagement);
    const bajadaText = useSelector((state) => state.crearNota.bajada);
    const epigrafeImagenPpal = useSelector((state) => state.crearNota.epigrafeImagenPpal);
    const id_nota_borrador = useSelector((state) => state.crearNota.id_nota_borrador);
    const distribucionFechaVencimiento = useSelector((state) => state.distribucionNota.fecha_vencimiento);
    const distribucionComentarios = useSelector((state) => state.distribucionNota.comentarios);
    const distribucionMetaTitulo = useSelector((state) => state.distribucionNota.meta_titulo);
    const distribucionMetaEngagement = useSelector((state) => state.distribucionNota.meta_engagement);
    const distribucionXDescripcion = useSelector((state) => state.distribucionNota.x_descripcion);
    const distribucionYtTitulo = useSelector((state) => state.distribucionNota.yt_titulo);
    const distribucionYtDescripcion = useSelector((state) => state.distribucionNota.yt_descripcion);
    const distribucionYtLink = useSelector((state) => state.distribucionNota.yt_link);
    const distribucionSearchTitulo = useSelector((state) => state.distribucionNota.search_titulo);
    const distribucionSearchDescripcion = useSelector((state) => state.distribucionNota.search_descripcion);
    const distribucionDiferida = useSelector((state) => state.distribucionNota.diferida);
    const distribucionFechaDiferida = useSelector((state) => state.distribucionNota.fecha_diferida);
    const distribucionHoraDiferida = useSelector((state) => state.distribucionNota.hora_diferida);

    const tipoAutor = useSelector((state) => state.crearNota.autor);
    const id_noti = useSelector((state) => state.crearNota.id_noti);
    const id_att = useSelector((state) => state.crearNota.id_att);
    const clienteDeLaNota = useSelector((state) => state.crearNota.cliente)
    const idClienteDeLaNota = useSelector((state) => state.crearNota.id_cliente)
    const demo = useSelector((state) => state.crearNota.demo.nombre)
    const cliente = clienteDeLaNota;
    const { pais, provincia, municipio } = useUbicacionNota();
    // Home donde sale la nota: el nivel más chico que tenga nombre
    const homeDeLaNota = (municipio?.nombre || provincia?.nombre || pais?.nombre || '').toUpperCase();
    const url = useSelector((state) => state.crearNota.url);

    // Filtrar los attachments para obtener solo los válidos 
    const attachments = useSelector((state) => state.crearNota.atachments);
    const atachmentsValidos = Object.entries(attachments)
        .filter(([, value]) => value !== null)
        .reduce((obj, [key, value]) => {
            obj[key] = value;
            return obj;
        }, {});

    const attachmentsArchivos = useSelector((state) => state.crearNota.atachmentsArchivos);
    const atachmentsArchivosValidos = Object.entries(attachmentsArchivos)
        .filter(([, value]) => value !== null)
        .reduce((obj, [key, value]) => {
            obj[key] = value;
            return obj;
        }, {});

    const transformarContenidoAHTML = (contenidos) => {
        if (!contenidos || !Array.isArray(contenidos)) {
            return '';
        }
        return contenidos.reduce((html, contenido) => {
            const etiquetaAbrir = contenido[2];
            const etiquetaCerrar = contenido[3];
            if (contenido[0] == "imagen" || (contenido[0] == "video") 
                || (contenido[0] == "archivoPDF") || (contenido[0] == "carrusel")) {
                return html + etiquetaAbrir;
            }
            return html + etiquetaAbrir + contenido[1] + etiquetaCerrar;
        }, '');
    };

    // Si el cliente tiene un plan, primero se generan los gastos de la nota y sus montos se
    // guardan en Distribución junto con el resto de los datos (un solo PATCH).
    const gastosDelPlan = async (idGeneracion) => {
        try {
            const r = await generarGastosDePlan({
                token: TOKEN,
                idCliente: idClienteDeLaNota,
                idGeneracion,
                titulo,
                usuarioId: datosUsuario?.id,
            });
            const numero = r.presupuesto ? `#${r.presupuesto.presupuesto_id}` : '';
            if (r.estado === 'sin_notas') {
                toastError(`El plan ${numero} ya usó todas sus notas: no se generó el gasto de esta nota.`);
            } else if (r.estado === 'generado' && r.fallidos) {
                toastError(`No se pudieron generar ${r.fallidos} gasto(s) del plan ${numero}. Cargalos desde Gastos.`);
            } else if (r.estado === 'generado') {
                toastExito(`Se generaron los gastos de la nota en el plan ${numero}`);
            }
            return r.montosDistribucion || {};
        } catch (error) {
            console.error("Error al generar los gastos del plan:", error);
            toastError("No se pudieron generar los gastos del plan. Cargalos desde Gastos.");
            return {};
        }
    };

    const enviarADistribucion = async (idGeneracion) => {
        const montosPlan = await gastosDelPlan(idGeneracion);
        try {
            await actualizarDistribucionGeneracion(TOKEN, idGeneracion, {
                ...armarPayloadDistribucion({
                    fecha_vencimiento: distribucionFechaVencimiento,
                    comentarios: distribucionComentarios,
                    meta_titulo: distribucionMetaTitulo,
                    meta_engagement: distribucionMetaEngagement,
                    x_descripcion: distribucionXDescripcion,
                    youtube_titulo: distribucionYtTitulo,
                    youtube_descripcion: distribucionYtDescripcion,
                    youtube_link_video: distribucionYtLink,
                    search_titulo: distribucionSearchTitulo,
                    search_descripcion: distribucionSearchDescripcion,
                    diferida: distribucionDiferida,
                    fecha_diferida: distribucionFechaDiferida,
                    hora_diferida: distribucionHoraDiferida,
                }),
                ...montosPlan,
                cliente,
            });
            toastExito("La nota se envió a distribución");
        } catch (error) {
            console.error("Error al guardar los datos de distribución:", error);
            toastError("La nota se publicó, pero no se pudo enviar a distribución. Reintentá desde el listado o avisá a soporte.");
        }
    };

    const clickear_en_publicar_nota = async () => {
        setIsLoading(true);
        setErrorMessage("");

        const contenidoHTMLSTR = transformarContenidoAHTML(contenidoNota);

        try {
            const response = await clickearEnPublicarNota({
                status,
                id_nota_borrador,
                TOKEN,
                titulo,
                url,
                categoriasActivas,
                notaCargada,
                contenidoHTMLSTR,
                datosUsuario,
                image,
                imagefeed,
                comentario,
                selectedOptionDistribucion,
                isCheckedDistribucionPrioritaria,
                isCheckedDemo,
                isCheckedNoHome,
                tipoContenido,
                fechaPublicacion,
                fecha,
                itemsEtiquetas,
                engagementText,
                bajadaText,
                tipoAutor,
                provincia,
                municipio,
                pais,
                // Solo se manda el video si la nota todavía tiene el bloque de video
                archivo: contenidoNota.some((c) => c[0] === 'video') ? archivo : null,
                id_noti,
                id_att,
                cliente,
                id_cliente: idClienteDeLaNota,
                demo,
                epigrafeImagenPpal,
                ...atachmentsValidos,
                ...atachmentsArchivosValidos,
                setIsLoading,
                setShowModal,
                navigate,
            });

            if (response.status === "true") {
                console.log("Nota publicada con éxito");
                // Ya está en el servidor: se borra la copia local de esta nota
                cerrarBorrador(store.getState().crearNota.claveEdicion);
                console.log('response en boton: ', response);
                setIdNotaPublicada(response.item);

                if (status === "PUBLICADO" && selectedOptionDistribucion == 1) {
                    enviarADistribucion(response.item);
                }

                setShowModal(true); // Muestra el modal de éxito
            } else {
                throw new Error("Hemos tenido un problema en el servidor, por favor comuníquese con el soporte.");
            }
        } catch (error) {
            setErrorMessage(error.message || "Ocurrió un error inesperado.");
            setShowModal(true);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <Button
                onClick={() => setShowConfirmModal(true)}
                id="botonPublicar"
                variant="primary"
                className={`publicarNota__boton publicarNota__boton--${status === "EN REVISION" ? "revision" : status === "BORRADOR" ? "borrador" : "publicar"}`}
                disabled={isLoading || !imagefeed || !image || categoriasActivas.length < 1}
            >
                <img src="/images/send.png" alt="" className="icon me-2 icono_tusNotas" />
                {status === "EN REVISION" ? "Enviar a revisión" : status === "BORRADOR" ? "Guardar borrador" : "Publicar"}
            </Button>

            <Modal show={showModal} onHide={() => setShowModal(false)} centered>
                <Modal.Header>
                    <Modal.Title>
                        {isLoading
                            ? "Estamos enviando la nota"
                            : errorMessage
                            ? "Error al enviar la nota"
                            : "Nota enviada con éxito"}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {isLoading ? (
                        <div className="text-center">
                            <p className="mt-3">Por favor, espera mientras enviamos tu nota.</p>
                        </div>
                    ) : errorMessage ? (
                        <div className="text-center">
                            <p>{errorMessage}</p>
                            <Button variant="danger" onClick={() => setShowModal(false)}>
                                Cerrar
                            </Button>
                        </div>
                    ) : (
                        <div className="text-center">
                            <p>Tu nota ha sido enviada correctamente.</p>

                            
                            <Button
                                variant="primary"
                                onClick={() => {
                                    setShowModal(false);
                                    navigate(es_editor ? "/notasEditorial" : "/notas"); // Redirigir a la página de notas
                                }}
                            >
                                Ir a Notas
                            </Button>
                            <BotonModalIframes id_nota={idNotaPublicada} token={TOKEN} />

                        </div>
                    )}
                </Modal.Body>
            </Modal>
            {/* MODAL DE CONFIRMACION */}
            <Modal show={showConfirmModal} onHide={() => setShowConfirmModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>Confirmar publicación</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p>¿Estás seguro de que querés {status === "EN REVISION" ? "enviar esta nota a revisión" : status === "BORRADOR" ? "guardar el borrador" : "publicar esta nota"}?</p>
                    <p>{status === "PUBLICADO" && (homeDeLaNota ? `En la home de ${homeDeLaNota}` : 'Sin home asignada')}</p>
                    {status === "PUBLICADO" && <p>{ clienteDeLaNota ? `y con cuenta ${clienteDeLaNota}` : 'y SIN CUENTA'}</p>}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowConfirmModal(false)}>
                        Cancelar
                    </Button>
                    {/* <BotonModalIframes/> */}
                    <Button variant="primary" onClick={() => {
                        setShowConfirmModal(false);
                        clickear_en_publicar_nota();
                    }}>
                        Confirmar
                    </Button>
                </Modal.Footer>
            </Modal>
        </>
    );
};

export default BotonPublicarNota;