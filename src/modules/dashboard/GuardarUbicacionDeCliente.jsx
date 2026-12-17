import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { updatePaisUsuario, updateProvinciaUsuario, updateMunicipioUsuario } from '@/store/formularioSlice';
import { obtenerPaises, obtenerProvincias, obtenerMunicipios } from '@/api/geosApi';
import { obtenerClientes } from '@/api/apis';

const ID_ARGENTINA = 1; // clientes viejos sin pais_id

const mismoId = (a, b) => a != null && a !== '' && String(a) === String(b);
const comoLista = (datos) => (Array.isArray(datos) ? datos : []);

/**
 * Guarda en formulario (paisUsuario, provinciaUsuario, municipioUsuario) la ubicación del
 * cliente de la cuenta. useUbicacionNota la usa para completar las notas nuevas.
 * Sin cliente, o con un cliente sin ubicación, quedan vacías: nunca la de otro cliente.
 */
const GuardarUbicacionDeCliente = ({ id_cliente }) => {
    const TOKEN = useSelector((state) => state.formulario.token);
    const geo = useSelector((state) => state.formulario.geo);
    const dispatch = useDispatch();

    useEffect(() => {
        let cancelado = false;
        const guardar = (pais = '', provincia = '', municipio = '') => {
            if (cancelado) return;
            dispatch(updatePaisUsuario(pais));
            dispatch(updateProvinciaUsuario(provincia));
            dispatch(updateMunicipioUsuario(municipio));
        };

        if (!id_cliente) {
            guardar();
            return () => { cancelado = true; };
        }

        const buscarUbicacion = async () => {
            const cliente = comoLista(await obtenerClientes(TOKEN))
                .find((c) => mismoId(c.id, id_cliente));
            if (!cliente) return guardar();

            const idPais = cliente.pais_id || ID_ARGENTINA;
            const paises = geo?.length ? geo : comoLista(await obtenerPaises());
            const paisEncontrado = paises.find((p) => mismoId(p.pais_id, idPais));
            const pais = paisEncontrado ? { nombre: paisEncontrado.nombre, pais_id: paisEncontrado.pais_id } : '';

            const provincia = cliente.provincia_id
                ? comoLista(await obtenerProvincias(idPais)).find((p) => mismoId(p.provincia_id, cliente.provincia_id)) || ''
                : '';

            const municipio = provincia && cliente.municipio_id
                ? comoLista(await obtenerMunicipios(provincia.provincia_id)).find((m) => mismoId(m.municipio_id, cliente.municipio_id)) || ''
                : '';

            guardar(pais, provincia, municipio);
        };

        // Si falla la red se conserva lo que ya había: es mejor que dejar la nota sin home
        buscarUbicacion().catch((error) => console.error('Error al obtener la ubicación del cliente:', error));

        return () => { cancelado = true; };
    }, [TOKEN, id_cliente, geo, dispatch]);

    return null;
};

export default GuardarUbicacionDeCliente;
