import { useSelector } from 'react-redux';
import { mismoNombre } from '@/shared/utils/mismoNombre';

/**
 * País, provincia y municipio con los que se publica la nota (define en qué home sale).
 * Lo usan Publicar y Vista previa: los dos tienen que mandar SIEMPRE lo mismo.
 *
 * - Nota nueva (o duplicada): lo que quedó sin elegir se completa con lo de la cuenta,
 *   para que la nota nazca en la home de su cliente aunque este no lo haya cargado.
 *   Al guardarse, el editorial ya lo ve precargado.
 *   · País: el "Argentina" inicial del store (marcado `porDefecto`) cuenta como sin elegir.
 *   · Provincia y municipio de la cuenta solo se usan si la nota es del país de la cuenta:
 *     nunca se manda una provincia de otro país ni un municipio de otra provincia.
 * - Nota existente: manda siempre lo que dicen los selectores, "Ninguno" incluido
 *   (así el editorial puede cambiar la nota de home).
 *
 * "Sin elegir" = null (se eligió "Ninguno") o el objeto vacío inicial ({ nombre: "" }).
 */
const sinElegir = (ubicacion) => !ubicacion?.nombre;

export const resolverUbicacionNota = ({
    idNoti,
    paisSelector,
    provinciaSelector,
    municipioSelector,
    paisDeLaCuenta,
    provinciaDeLaCuenta,
    municipioDeLaCuenta,
}) => {
    const esNotaNueva = !idNoti || String(idNoti) === '0';
    if (!esNotaNueva) {
        return { pais: paisSelector, provincia: provinciaSelector, municipio: municipioSelector };
    }

    const paisSinElegir = sinElegir(paisSelector) || paisSelector?.porDefecto;
    const pais = paisSinElegir && !sinElegir(paisDeLaCuenta) ? paisDeLaCuenta : paisSelector;

    const esPaisDeLaCuenta = mismoNombre(pais?.nombre, paisDeLaCuenta?.nombre);
    const provincia = sinElegir(provinciaSelector) && esPaisDeLaCuenta
        ? provinciaDeLaCuenta
        : provinciaSelector;
    const municipio = sinElegir(municipioSelector) && esPaisDeLaCuenta
        && mismoNombre(provincia?.nombre, provinciaDeLaCuenta?.nombre)
        ? municipioDeLaCuenta
        : municipioSelector;
    return { pais, provincia, municipio };
};

const useUbicacionNota = () => {
    const idNoti = useSelector((state) => state.crearNota.id_noti);
    const paisSelector = useSelector((state) => state.crearNota.pais);
    const provinciaSelector = useSelector((state) => state.crearNota.provincia);
    const municipioSelector = useSelector((state) => state.crearNota.municipio);
    const paisDeLaCuenta = useSelector((state) => state.formulario.paisUsuario);
    const provinciaDeLaCuenta = useSelector((state) => state.formulario.provinciaUsuario);
    const municipioDeLaCuenta = useSelector((state) => state.formulario.municipioUsuario);

    return resolverUbicacionNota({
        idNoti,
        paisSelector,
        provinciaSelector,
        municipioSelector,
        paisDeLaCuenta,
        provinciaDeLaCuenta,
        municipioDeLaCuenta,
    });
};

export default useUbicacionNota;
