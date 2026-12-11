import React, { useEffect, useState } from 'react';
import EstadoVacio from '@/shared/components/EstadoVacio';
import "./InteraccionPorNota.css";
import { useSelector, useDispatch } from 'react-redux';
import { obtenerTopMedios } from '@/api/dashboardApi';
import { setMediosMayorInteraccion } from '@/store/interaccionesPorNotaSlice';
import { formatNumberMiles } from '@/modules/dashboard/Dashboard';
import { filtrarUltimosMeses } from '@/shared/components/charts/Barplot';

const multiplicador = 1

function formatearTextoNombre(texto) {
    if (texto) {
        let textoCortado = texto.split('.')[0];
        let textoFormateado = textoCortado.charAt(0).toUpperCase() + textoCortado.slice(1).toLowerCase();
        return textoFormateado;
    } else {
        return texto;
    }
}

function reduceBykeyMedios(lista_medios) {
    let sitios = {};
    for (let medio of lista_medios) {
        if (!sitios[medio.sitio]) {
            sitios[medio.sitio] = {
                ...medio,
                impresiones: Number(medio.impresiones) * multiplicador
            };
        } else {
            sitios[medio.sitio].impresiones += Number(medio.impresiones);
        }
    }
    return sitios;
}

const MediosMasRelevantes = ({datosLocales, paisFiltro}) => {
    const cliente_id = useSelector((state) => state.formulario.id_cliente);
    const periodos_api = useSelector((state) => state.dashboard.periodos_api);
    const dispatch = useDispatch();
    const token = useSelector((state) => state.formulario.token);
    const FiltroActual = useSelector((state) => state.dashboard.filtro);
    const ultimaFechaCargadaBarplot = useSelector((state) => state.barplot.ultimaFechaCargadaBarplot);
    const CANTIDAD_MEDIOS_A_MOSTRAR = 5
    const [cargando, setCargando] = useState(true);
    console.log("datos adentro de medios", datosLocales)

    useEffect(() => {
        setCargando(true);
        obtenerTopMedios(token, cliente_id, {
            periodos: periodos_api,
            pais_id: paisFiltro?.pais_id
        })
        .then((medios) => {
            if (medios) {
                dispatch(setMediosMayorInteraccion(medios));
            }
        })
        .catch((error) => {
            console.error('Error al hacer la solicitud:', error);
        })
        .finally(() => setCargando(false));
    }, [cliente_id, ultimaFechaCargadaBarplot, paisFiltro]);

    const meses = filtrarUltimosMeses(useSelector(state => state.interaccionesPorNota.mediosMayorInteraccion || []), FiltroActual, 'periodo');
    let todas_los_medios = [];
    for (let mes of meses) {
        todas_los_medios.push(...mes.medios);
    }
    const todos_los_medios_sin_repetir = Object.values(reduceBykeyMedios(todas_los_medios));
    const listaTresMedios = todos_los_medios_sin_repetir.sort((medioA, medioB) => Number(medioB.impresiones) - Number(medioA.impresiones)).slice(0, CANTIDAD_MEDIOS_A_MOSTRAR);
    console.log(listaTresMedios);

    const renderMedio = (medio) => (
        <div className='datosRelevantes__fila' key={medio.sitio}>
            <div>
                <img src={`https://www.google.com/s2/favicons?domain=${medio.sitio}&sz=64`} alt="Icono 1" className='imagenWidwetInteracciones' />
            </div>
            <div className='columnaInteraccion'>
                <div className='nombre_plataforma'>
                    {formatearTextoNombre(medio.sitio)}
                </div>
                <div>
                    <a href={`https://${medio.sitio}`} className='linkPlataforma'>{medio.sitio}</a>
                </div>
            </div>
            <div className='totales_widget impresionesWidget'>
                <p>{formatNumberMiles(medio.impresiones)}</p>
            </div>
        </div>
    );

    const mediosAMostrar = (datosLocales ? datosLocales.tresMedios : listaTresMedios) || [];

    return (
        <div className="container-fluid">
            <div className='row titulo_relevantes'>
                <p>Impresiones en medios más relevantes
                    <img src="/images/help-circle.png" alt="Descripción" className="info-icon no-print" title="Son los medios de mayor relevancia en los que difundimos tus notas. Las impresiones son la contabilización de cada vez que una persona abrió una pagina de estos medios donde se encontraba presente la difusión de tu contenido." />
                </p>
            </div>
            {mediosAMostrar.length > 0 ? mediosAMostrar.map(renderMedio) : (
                <EstadoVacio
                    icono="bi-newspaper"
                    titulo="Todavía no hay impresiones en medios"
                    cargando={cargando && !datosLocales}
                >
                    Acá vas a ver los medios donde tu contenido tuvo más impresiones.
                </EstadoVacio>
            )}
        </div>
    );
};

export default MediosMasRelevantes;