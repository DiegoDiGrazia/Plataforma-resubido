import React, { useState, useEffect } from 'react';
import EstadoVacio from '@/shared/components/EstadoVacio';
import "./InteraccionPorNota.css";
import { obtenerTopMediosNoticia } from '@/api/dashboardApi';
import { formatNumberMiles } from '@/modules/dashboard/Dashboard';
const multiplicador= 1

function formatearTextoNombre(texto) {
    if(texto) {
        const textoCortado = texto.split('.')[0];
        return textoCortado.charAt(0).toUpperCase() + textoCortado.slice(1).toLowerCase();
    }
}

function reduceByKeyMedios(lista_medios) {
    return lista_medios.reduce((sitios, medio) => {
        if (!sitios[medio.sitio]) {
            sitios[medio.sitio] = {
                ...medio,
                impresiones: Number(medio.impresiones) * multiplicador,
            };
        } else {
            sitios[medio.sitio].impresiones += Number(medio.impresiones);
        }
        return sitios;
    }, {});
}

// mediosMock (public/mocksData/datosPorId.json → "medios"): si viene, reemplaza a la API
const MediosMasRelevantesNotas = ({ id_noti, TOKEN, cliente_id, mediosMock, paisFiltro }) => {
    const [mediosNota, setMediosNota] = useState([]);
    const [cargando, setCargando] = useState(true);

    useEffect(() => {
        if (mediosMock) {
            setMediosNota(mediosMock);
            setCargando(false);
            return;
        }
        if (!cliente_id || !id_noti) return;
        let activo = true;
        setCargando(true);
        obtenerTopMediosNoticia(TOKEN, cliente_id, id_noti, paisFiltro?.pais_id)
            .then((resultado) => {
                if (activo && resultado) setMediosNota(resultado[0]?.medios || []);
            })
            .catch((error) => {
                console.error('Error al hacer la solicitud:', error);
            })
            .finally(() => { if (activo) setCargando(false); });
        return () => { activo = false; };
    }, [TOKEN, id_noti, cliente_id, paisFiltro, mediosMock]);

    const todosLosMediosSinRepetir = Object.values(reduceByKeyMedios(mediosNota));
    const listaTresMedios = todosLosMediosSinRepetir
        .sort((medioA, medioB) => medioB.impresiones - medioA.impresiones)
        .slice(0, 5);

    const renderMedio = (medio, index) => (
        <div key={index} className='datosRelevantes__fila medioRowNota'>
            <div>
                <img src={`https://www.google.com/s2/favicons?domain=${medio.sitio}&sz=64`} alt="Icono" className='imagenWidwetInteracciones' />
            </div>
            <div>
                <div className='nombre_plataforma'>{formatearTextoNombre(medio.sitio)}</div>
                <div>
                    <a href={`https://www.${medio.sitio}`}className='linkPlataforma'>{`www.${medio.sitio}`}</a>
                </div>
            </div>
            <div className='totales_widget impresionesWidget'>
                <p>{formatNumberMiles(medio.impresiones)}</p>
            </div>
        </div>
    );

    return (
        <div className="medios-relevantes">
            <div className='row pt-3 titulo_relevantes'>
                <p>
                    Medios más relevantes
                    <img src="/images/help-circle.png" alt="Descripción" className="info-icon no-print" title="Son los medios de mayor relevancia en los que difundimos tus notas. Las impresiones son la contabilización de cada vez que una persona abrió una pagina de estos medios donde se encontraba presente la difusión de tu contenido." />
                </p>
            </div>
            {listaTresMedios.length > 0 ? listaTresMedios.map(renderMedio) : (
                <EstadoVacio icono="bi-newspaper" titulo="Todavía no hay impresiones en medios" cargando={cargando}>
                    Cuando la nota se difunda en otros medios, vas a ver acá en cuáles tuvo más impresiones.
                </EstadoVacio>
            )}
        </div>
    );
};

export default MediosMasRelevantesNotas;