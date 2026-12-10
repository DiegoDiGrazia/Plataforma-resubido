import React, { useEffect, useState } from 'react';
import EstadoVacio from '@/shared/components/EstadoVacio';
import "./InteraccionPorNota.css";
import { useSelector, useDispatch } from 'react-redux';
import { obtenerTopCategorias } from '@/api/dashboardApi';
import { setCategoriasMayorInteraccion } from '@/store/interaccionesPorNotaSlice';
import { formatNumberMiles } from '@/modules/dashboard/Dashboard';
import { filtrarUltimosMeses } from '@/shared/components/charts/Barplot';

function reduceBykeyCategorias(lista_medios) {
    let sitios = {};
    for (let medio of lista_medios) {
        if (!sitios[medio.categoria]) {
            sitios[medio.categoria] = {
                ...medio,
                interacciones: Number(medio.interacciones),
                impresiones: Number(medio.interacciones)
            };
        } else {
            sitios[medio.categoria].interacciones += Number(medio.interacciones);
        }
    }
    return sitios;
}

const CategoriasMasRelevantes = ({datosLocales, paisFiltro}) => {
    const cliente_id = useSelector((state) => state.formulario.id_cliente);
    const periodos_api = useSelector((state) => state.dashboard.periodos_api);
    const dispatch = useDispatch();
    const token = useSelector((state) => state.formulario.token);
    const FiltroActual = useSelector((state) => state.dashboard.filtro);
    const ultimaFechaCargadaBarplot = useSelector((state) => state.barplot.ultimaFechaCargadaBarplot);
    const [cargando, setCargando] = useState(true);

    useEffect(() => {
        let periodos = periodos_api.split(",");
        let fecha_inicio_creacion = `${periodos[0]}-01`;
        let [anio, mes] = periodos[periodos.length - 1].split("-");
        let ultimo_dia = new Date(anio, mes, 0).getDate(); // mes siguiente (implícito) y día 0 => último día del mes anterior
        let fecha_fin_creacion = `${anio}-${mes}-${ultimo_dia.toString().padStart(2, '0')}`;
        setCargando(true);
        obtenerTopCategorias(token, cliente_id, {
            fecha_inicio_creacion,
            fecha_fin_creacion,
            periodos: periodos_api,
            pais_id: paisFiltro?.pais_id
        })
        .then((categorias) => {
            if (categorias) {
                dispatch(setCategoriasMayorInteraccion(categorias));
            }
        })
        .catch((error) => {
            console.error('Error al hacer la solicitud:', error);
        })
        .finally(() => setCargando(false));
    }, [cliente_id, ultimaFechaCargadaBarplot, paisFiltro]);

    const categoriasPorMes = filtrarUltimosMeses(useSelector(state => state.interaccionesPorNota.categoriasMayorInteraccion || []), FiltroActual, 'periodo');
    const categoriasLocalesPorMes = filtrarUltimosMeses(datosLocales?.tresCategorias || [], FiltroActual, 'periodo');
    let todasLasCategorias = [];
    for (let mes of datosLocales ? categoriasLocalesPorMes : categoriasPorMes) {
        const categoriasDelMes = mes?.categorias ?? mes?.categoria;
        if (Array.isArray(categoriasDelMes)) {
            todasLasCategorias.push(...categoriasDelMes.filter((cat) => cat?.categoria));
        }
    }
    const categoriasSinRepetir = Object.values(reduceBykeyCategorias(todasLasCategorias));
    const listaTresCategorias = categoriasSinRepetir.sort((categoriaA, categoriaB) => Number(categoriaB.interacciones) - Number(categoriaA.interacciones)).slice(0, 3);

    const renderCategoria = (categoria) => (
        <div className='datosRelevantes__fila datosRelevantes__fila--sin-imagen' key={categoria.categoria}>
            <div>
                <div className='nombre_plataforma nombre_categoria'>
                    {categoria.categoria}
                </div>
            </div>
            <div className='totales_widget impresionesCategorias123'>
                <p>{formatNumberMiles(categoria.interacciones)}</p>
            </div>
        </div>
    );

    return (
        <div className="container-fluid">
            <div className='row titulo_relevantes'>
                <p>Categorías más relevantes
                    <img src="/images/help-circle.png" alt="Descripción" className="info-icon no-print" title="Son las categorías de tu contenido en las que generaste mayores intereses de los usuarios que las vieron." />
                </p>
            </div>
            {listaTresCategorias.length > 0 ? listaTresCategorias.map(renderCategoria) : (
                <EstadoVacio
                    icono="bi-tags"
                    titulo="Todavía no hay categorías destacadas"
                    cargando={cargando && !datosLocales}
                >
                    Acá vas a ver las categorías de tus notas que más interés generaron.
                </EstadoVacio>
            )}
        </div>
    );
};

export default CategoriasMasRelevantes;