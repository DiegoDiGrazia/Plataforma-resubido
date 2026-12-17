import { createSlice } from "@reduxjs/toolkit";


const formularioSlice = createSlice({
    name: "formulario",
    initialState: {
        email: "",
        contraseña: "",
        token: "",
        // Vencimiento del token en ms (Date.getTime()), del expires_at del login. null = desconocido.
        expiresAt: null,
        status: "",
        codigoRecuperacion : "",
        cliente:"",
        id_cliente: null,
        id_usuario :"",
        es_editor : false,
        usuario: "",
        todosLosClientesActivado: false,
        paisUsuario: "",
        provinciaUsuario: "",
        municipioUsuario: "",
        paginasDelUsuario: [],
        notaFreemiumDistribucion: {},
        geo: [],
        contratoConFacturacionAbierta: true,

    },
    reducers: {
        updateEmail: (state, action) => {
            state.email = action.payload;  // Asignación directa para cadenas de texto
        },
        updateContratoConFacturacionAbierta: (state, action) => {
            state.contratoConFacturacionAbierta = action.payload;  // Asignación directa para cadenas de texto
        },
        updateToken: (state, action) => {
            state.token = action.payload;  // Asignación directa para cadenas de texto
        },
        updateStatus: (state, action) => {
            state.status = action.payload;  // Asignación directa para cadenas de texto
        },
        updateCliente: (state, action) => {
            state.cliente = action.payload;  // Asignación directa para cadenas de texto
        },
        updateIdCliente: (state, action) => {
            // Siempre number o null ("" o null = ningun cliente seleccionado)
            const id = action.payload;
            state.id_cliente = id === "" || id == null ? null : Number(id);
        },
        updateEsEditor: (state, action) => {
            state.es_editor = action.payload;  // Asignación directa para cadenas de texto
        },
        updateUsuario: (state, action) =>{
            state.usuario = action.payload;
        },
        updatePaisUsuario: (state, action) => {
            state.paisUsuario = action.payload;
        },
        updateProvinciaUsuario: (state, action) => {
            state.provinciaUsuario = action.payload;  // Asignación directa para cadenas de texto
        },
        updateMunicipioUsuario: (state, action) => {
            state.municipioUsuario = action.payload;  // Asignación directa para cadenas de texto
        },
        updateNotaFreemiumDistribucion: (state, action) => {
            state.notaFreemiumDistribucion = action.payload;  // Asignación directa para cadenas de texto
        },

        updateActivarTodosLosClientes: (state,action ) =>{
            state.todosLosClientesActivado = action.payload;
        },
        updateExpiresAt: (state, action) => {
            state.expiresAt = action.payload;
        },
        updateGeo: (state, action) => {
            state.geo = action.payload;  // Asignación directa para cadenas de texto
        },
        updatePaginasDelUsuario: (state, action) => {
            state.paginasDelUsuario = action.payload;  // Asignación directa para cadenas de texto
        },
        resetFormulario: (state) => {
            state.email = "";
            state.contraseña = "";
            state.token = "";
            state.expiresAt = null;
            state.status = "";
            state.codigoRecuperacion = "";
            state.cliente = "";
            state.id_cliente = null;
            state.id_usuario = "";
            state.es_editor = false;
            state.contratoConFacturacionAbierta = true;
            state.usuario = "";
            state.todosLosClientesActivado = false;
            state.paisUsuario = "";
            state.provinciaUsuario = "";
            state.municipioUsuario = "";
            state.paginasDelUsuario = [];
            state.notaFreemiumDistribucion = {};
        },
    }
});

export const { updateEmail,updateContratoConFacturacionAbierta,updateEsEditor,updateMunicipioUsuario,
updatePaginasDelUsuario, updateNotaFreemiumDistribucion, updatePaisUsuario, updateProvinciaUsuario, updateGeo,
    updateToken, updateExpiresAt, updateCliente, updateIdCliente, setTodosLosClientes,updateUsuario, updateActivarTodosLosClientes,resetFormulario } = formularioSlice.actions;
export default formularioSlice.reducer;