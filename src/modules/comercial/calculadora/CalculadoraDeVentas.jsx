import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { obtenerPoblacion } from '@/api/apisUsuarios';
import { obtenerGeo } from '@/api/geosApi';
import ArbolDistribucion from '@/shared/components/ArbolDistribucion';
import SelectorNumerosEnteros from '@/shared/components/form/SelectorNumerosEnteros';
import TablaReadOnly from './TablaReadOnly';
import InputNumerico from '@/shared/components/form/InputNumerico';
import { descargarExcel } from '@/shared/utils/creacionCSV';
import TablasPorPresupuesto from './TablasPorPresupuesto';
import FiltrosMobile from '@/shared/components/form/FiltrosMobile';
import useEsMobile from '@/shared/hooks/useEsMobile';
import SelectorCliente from '@/shared/components/SelectorCliente';
import { crearPresupuesto, actualizarPresupuesto} from '@/api/presupuestosApi';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { toastExito, toastError } from '@/shared/utils/toastify/toastify.jsx';
import { ESTADO_EN_REVISION, estaAprobado } from '@/shared/utils/presupuestoContrato';

const CalculadoraDeVentas = ({ datosEdicion, onGuardadoExitoso }) => {

  const [pais, setPais] = useState("Argentina");
  const [provincia, setProvincia] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [poblacionEstimada, setPoblacionEstimada] = useState("");
  const [paises, setPaises] = useState([]);

  const TOKEN = useSelector((state) => state.formulario.token);
  const USUARIO_ID = useSelector((state) => state.formulario.usuario?.id);
  const CLIENTE_ID = useSelector((state) => state.formulario.id_cliente);
  const NOMBRE_CLIENTE = useSelector((state) => state.formulario.cliente);
  const esMobile = useEsMobile();

  const [cantidadDeNotas, setCantidadDeNotas] = useState(1);
  const [alcancePorNota, setalcancePorNota] = useState(null);
  const [rentabilidad, setRentabilidad] = useState(65);
  const [feeAgencia, setFeeAgencia] = useState(15);

  const [showExcelModal, setShowExcelModal] = useState(false);
  const [excelFileName, setExcelFileName] = useState("Presupuesto");
  const [exportPlatforms, setExportPlatforms] = useState([true, true, true, true]);
  const [exportSearch, setExportSearch] = useState(true);
  const [exportApi, setExportApi] = useState(true);

  const [showGuardarModal, setShowGuardarModal] = useState(false);
  const [presupuestoAGuardarId, setPresupuestoAGuardarId] = useState(null);
  const [nombrePresupuesto, setNombrePresupuesto] = useState("");
  const [guardandoPresupuesto, setGuardandoPresupuesto] = useState(false);

  const columns = ["CPM", "% Inversión", "Alcance", "Frecuencia", "Impresiones", "% Rentabilidad", "Costo mkt por nota", "Costo de Marketing", 'Costo con Fee', 'Precio de Venta'];
  const rows = ["dv360", "Meta", 'Youtube', 'X', "Totales"];
  const searchColumns = ["CPC", "Clics", "Costo en pesos", "Valor USD", "Costo en USD", "% Rentabilidad", "Costo con Fee", "Precio de Venta"];
  const searchRows = ["Search"];

  const apiRows = ["dv360", "Meta", "Youtube", "Totales"];
  const apiEditableColumns = []; 
  const currencyColumns = [0, 6, 7, 8, 9];
  const highlightedTotalColumns = [6, 7, 8, 9];
  const [apiSelectedRows, setApiSelectedRows] = useState([true, true, true]);
  const [apiData, setApiData] = useState([[]]);

  const [calculadorasExtras, setCalculadorasExtras] = useState([]);
  const [siguienteId, setSiguienteId] = useState(1);
  const datosPresupuestos = useRef({});

  const toggleApiRow = (index) => {
    setApiSelectedRows(prev => {
      const copy = [...prev];
      copy[index] = !copy[index];
      return copy;
    });
  };

  useEffect(() => {
    obtenerGeo()
      .then((data) => setPaises(Array.isArray(data) ? data : []))
      .catch((err) => console.error('Error al obtener geo:', err));
  }, [TOKEN]);

  useEffect(() => {
    if (datosEdicion) {
      setCantidadDeNotas(datosEdicion.notas || 1);
      setalcancePorNota(datosEdicion.usuarios_x_nota || 0);
      setRentabilidad(datosEdicion.rentabilidad || 65);
      setFeeAgencia(datosEdicion.fee_agencia || 15);

      if (paises.length && datosEdicion.pais_id) {
        const paisEncontrado = paises.find(p => String(p.pais_id) === String(datosEdicion.pais_id));
        if (paisEncontrado) {
          setPais(paisEncontrado);
          
          if (datosEdicion.provincia_id) {
            const provEncontrada = paisEncontrado.provincias?.find(pr => String(pr.provincia_id) === String(datosEdicion.provincia_id));
            if (provEncontrada) setProvincia(provEncontrada);
            
            if (datosEdicion.municipio_id && provEncontrada) {
              const munEncontrado = provEncontrada.municipios?.find(m => String(m.municipio_id) === String(datosEdicion.municipio_id));
              if (munEncontrado) setMunicipio(munEncontrado);
            }
          }
        }
      }
    }else {
      setPais("Argentina");
      setProvincia("");
      setMunicipio("");
    }
  }, [datosEdicion, paises]);

  useEffect(() => {
    if (datosEdicion && datosEdicion.descripcion) {
      setNombrePresupuesto(datosEdicion.descripcion);
    } else {
      setNombrePresupuesto("");
    }
  }, [datosEdicion]);

  const obtenerPaisId = (paises = [], nombrePais) => {
    if (!Array.isArray(paises) || !nombrePais) return null;
    const nombre = typeof nombrePais === 'string' ? nombrePais : nombrePais?.nombre;
    if (!nombre) return null;
    const paisEncontrado = paises.find((p) => p.nombre?.toLowerCase() === nombre.toLowerCase());
    return paisEncontrado?.pais_id ?? null;
  };

  useEffect(() => {
      const fetchPoblacion = async () => {
          if(!pais) return; 
          const poblacion = await obtenerPoblacion(
              TOKEN,
              municipio ? 'municipio' : provincia ? 'provincia' : 'pais',
              municipio ? municipio.municipio_id : provincia ? provincia.provincia_id : obtenerPaisId(paises, pais)
          );
          setPoblacionEstimada(poblacion);
      };
      fetchPoblacion();
  }, [pais, provincia, municipio, paises, TOKEN]);

  const agregarCalculadora = () => {
    setCalculadorasExtras([...calculadorasExtras, { id: siguienteId }]);
    setSiguienteId(siguienteId + 1);
  };

  const eliminarCalculadora = (id) => {
    setCalculadorasExtras(calculadorasExtras.filter(calc => calc.id !== id));
    delete datosPresupuestos.current[id];
  };

  const handleUpdateDatos = (id, infoCargada) => {
      datosPresupuestos.current[id] = infoCargada;
  };

  const handleAbrirModalGuardar = (idCalculadora) => {
    if (!CLIENTE_ID && !(datosEdicion && datosEdicion.cliente_id)) {
      toastError("Por favor, seleccioná una cuenta antes de guardar el presupuesto.");
      return;
    }
    
    setPresupuestoAGuardarId(idCalculadora);
    
    if (datosEdicion && datosEdicion.descripcion) {
      setNombrePresupuesto(datosEdicion.descripcion);
    } else {
      setNombrePresupuesto("");
    }
    
    setShowGuardarModal(true);
  };

  const confirmarGuardarPresupuesto = async () => {
    const info = datosPresupuestos.current[presupuestoAGuardarId];
    if (!info) return;

    // Un presupuesto aprobado (con contrato) no se edita.
    if (datosEdicion && estaAprobado(datosEdicion)) {
      toastError("El presupuesto está aprobado y ya no se puede editar.");
      return;
    }

    if (!nombrePresupuesto.trim()) {
      toastError("Por favor, ingresá un nombre para el presupuesto.");
      return;
    }

    const valorUsd = Number(info.searchData?.[0]?.[3] || 1400);
    const cpm_dv = Math.trunc(Number(poblacionEstimada?.gv?.cpm ?? 0) * 100) / 100;
    const cpm_meta = Math.trunc(Number(poblacionEstimada?.meta?.cpm ?? 0) * 100) / 100;
    const historicosCpm = [cpm_dv, cpm_meta, cpm_meta, 0];
    
    const nombresProductos = ["dv360", "Meta", "Youtube", "X"];

    const productos = [];

    for (let i = 0; i < nombresProductos.length; i++) {
      if (info.selectedRows[i]) {
        const fila = info.data[i] || [];
        const impresiones = Number(fila[4] || 0);
        const costoNota = Math.round(Number(fila[6] || 0));
        const costoMkt = Math.round(Number(fila[7] || 0));
        const costoFee = Math.round(Number(fila[8] || 0));

        productos.push({
          producto: nombresProductos[i],
          costo_unitario_manual: Number(fila[0] || 0),
          costo_unitario_historico: historicosCpm[i],
          costo_unitario_tipo: "CPM",
          porcentaje_inversion: Number(fila[1] || 0) / 100,
          alcance: Number(fila[2] || 0),
          factor: Number(fila[3] || 0),
          unidades: impresiones / 1000,
          rentabilidad_personalizada: Number(fila[5] || 0),
          costo_x_nota: costoNota,
          costo_x_nota_usd: valorUsd ? Number((costoNota / valorUsd).toFixed(2)) : 0,
          costo_marketing: costoMkt,
          costo_marketing_usd: valorUsd ? Number((costoMkt / valorUsd).toFixed(2)) : 0,
          costo_marketing_fee: costoFee,
          costo_marketing_fee_usd: valorUsd ? Number((costoFee / valorUsd).toFixed(2)) : 0,
          precio_venta: Math.round(Number(fila[9] || 0)),
        });
      }
    }

    // 2. Plataforma Search
    if (info.searchSelected?.[0]) {
      const sFila = info.searchData[0] || [];
      const sCostoPesos = Math.round(Number(sFila[2] || 0));
      const sCostoUsd = Number(sFila[4] || 0);
      const sCostoFee = Math.round(Number(sFila[6] || 0));
      const sCostoNota = cantidadDeNotas ? Math.round(sCostoPesos / cantidadDeNotas) : 0;

      productos.push({
        producto: "Search",
        costo_unitario_manual: Number(sFila[0] || 0),
        costo_unitario_historico: 400,
        costo_unitario_tipo: "CPC",
        porcentaje_inversion: 1,
        alcance: 0,
        factor: 1,
        unidades: Number(sFila[1] || 0),
        rentabilidad_personalizada: Number(sFila[5] || 0),
        costo_x_nota: sCostoNota,
        costo_x_nota_usd: valorUsd ? Number((sCostoNota / valorUsd).toFixed(2)) : 0,
        costo_marketing: sCostoPesos,
        costo_marketing_usd: Number(sCostoUsd.toFixed(2)),
        costo_marketing_fee: sCostoFee,
        costo_marketing_fee_usd: valorUsd ? Number((sCostoFee / valorUsd).toFixed(2)) : 0,
        precio_venta: Math.round(Number(sFila[7] || 0)),
      });
    }

    const payload = {
      cliente_id: Number(CLIENTE_ID) || Number(datosEdicion?.cliente_id), 
      usuario_id: Number(USUARIO_ID),
      descripcion: nombrePresupuesto.trim(),
      valor_usd: valorUsd,
      rentabilidad: Number(rentabilidad || 0),
      fee_agencia: Number(feeAgencia || 0),
      usuarios_x_nota: Number(alcancePorNota || 0),
      pais_id: Number(obtenerPaisId(paises, pais) || 0),
      provincia_id: Number(provincia?.provincia_id || 0),
      municipio_id: Number(municipio?.municipio_id || 0),
      notas: Number(cantidadDeNotas || 1),
      productos: productos
    };

    try {
      setGuardandoPresupuesto(true);
      
      if (datosEdicion && datosEdicion.presupuesto_id) {
        await actualizarPresupuesto(TOKEN, datosEdicion.presupuesto_id, payload);
        toastExito("¡Presupuesto actualizado exitosamente!");
      } else {
        // Todo presupuesto nuevo arranca en revisión (esperando el OK del cliente).
        await crearPresupuesto(TOKEN, { ...payload, estado: ESTADO_EN_REVISION });
        toastExito("¡Presupuesto guardado exitosamente!");
      }
      
      setShowGuardarModal(false);
      
      if (onGuardadoExitoso) {
        onGuardadoExitoso();
      }

    } catch (error) {
      console.error(error);
      toastError("Ocurrió un error al guardar el presupuesto.");
    } finally {
      setGuardandoPresupuesto(false);
    }
  };

  // CÁLCULO HISTÓRICO
  useEffect(() => {
    if(!poblacionEstimada ) return;

    const cpm_dv = Math.trunc(Number(poblacionEstimada?.gv?.cpm ?? 0) * 100) / 100;
    const cpm_meta = Math.trunc(Number(poblacionEstimada?.meta?.cpm ?? 0) * 100) / 100;

    const calcularFilaApi = (defaultCpm, defaultFrecuencia) => {
      const cpm = defaultCpm;
      const inversion = 100;
      const alcance_usuarios = alcancePorNota || 0;
      const frecuencia = defaultFrecuencia;
      const impresiones = cantidadDeNotas * alcance_usuarios * frecuencia;
      const rentabilidadFila = rentabilidad;
      const costo_marketing = (impresiones * cpm) / 1000;
      const costo_con_fee = costo_marketing * (feeAgencia / 100) + costo_marketing;
      const costo_mkt_por_nota = costo_marketing / cantidadDeNotas;
      const precio_de_venta = costo_con_fee / (1 - rentabilidadFila / 100);

      return [cpm, inversion, alcance_usuarios, frecuencia, impresiones, rentabilidadFila, costo_mkt_por_nota, costo_marketing, costo_con_fee, precio_de_venta];
    };

    const apiFilas = [
      { activo: apiSelectedRows[0], valores: calcularFilaApi(cpm_dv, 3) },
      { activo: apiSelectedRows[1], valores: calcularFilaApi(cpm_meta, 2) },
      { activo: apiSelectedRows[2], valores: calcularFilaApi(cpm_meta, 2) },
    ];

    const columnasASumar = [2, 4, 6, 7, 8, 9];
    const apiTotales = new Array(10).fill("");
    columnasASumar.forEach(i => apiTotales[i] = 0);

    apiFilas.forEach(fila => {
      if (!fila.activo) return;
      columnasASumar.forEach((i) => {
        apiTotales[i] += fila.valores[i];
      });
    });

    setApiData([
      apiFilas[0].valores,
      apiFilas[1].valores,
      apiFilas[2].valores,
      apiTotales
    ]);
  }, [poblacionEstimada, alcancePorNota, cantidadDeNotas, rentabilidad, feeAgencia, apiSelectedRows]);

  const confirmarDescargaExcel = () => {
    const datosAExportar = [];
    const columnasASumar = [2, 4, 6, 7, 8, 9];
    
    const exportarPresupuesto = (id, info, nombrePrincipal = false) => {
        if(!info) return;

        datosAExportar.push({}); 
        datosAExportar.push({ Plataforma: nombrePrincipal ? "--- PRESUPUESTO PRINCIPAL ---" : `--- PROPUESTA ALTERNATIVA #${id} ---` });

        let tienePlataformas = false;
        const exportTotales = new Array(columns.length).fill("");
        columnasASumar.forEach(i => exportTotales[i] = 0);

        // TABLAS PRINCIPALES
        for (let i = 0; i < rows.length - 1; i++) {
          if (info.selectedRows[i] && exportPlatforms[i]) { 
            tienePlataformas = true;
            let filaObj = { Plataforma: rows[i] };
            columns.forEach((columna, colIndex) => {
              filaObj[columna] = info.data[i]?.[colIndex] ?? "-";
              if (columnasASumar.includes(colIndex)) {
                  exportTotales[colIndex] += Number(info.data[i]?.[colIndex] || 0);
              }
            });
            datosAExportar.push(filaObj);
          }
        }

        if (tienePlataformas) {
            let filaTotales = { Plataforma: "Totales" };
            columns.forEach((columna, colIndex) => {
                filaTotales[columna] = columnasASumar.includes(colIndex) ? exportTotales[colIndex] : "-";
            });
            datosAExportar.push(filaTotales);
        }

        // TABLAS SEARCH
        if (info.searchSelected[0] && exportSearch) {
          datosAExportar.push({}); 
          datosAExportar.push({ Plataforma: "--- SEARCH ---" }); 
          
          let searchHeaderObj = { Plataforma: "Plataforma" };
          columns.forEach((columna, colIndex) => {
            searchHeaderObj[columna] = searchColumns[colIndex] || "";
          });
          datosAExportar.push(searchHeaderObj);

          let filaSearch = { Plataforma: searchRows[0] };
          columns.forEach((columna, colIndex) => {
            filaSearch[columna] = info.searchData[0]?.[colIndex] ?? "";
          });
          datosAExportar.push(filaSearch);
        }
    };

    exportarPresupuesto("principal", datosPresupuestos.current["principal"], true);

    calculadorasExtras.forEach(calc => {
        exportarPresupuesto(calc.id, datosPresupuestos.current[calc.id]);
    });

    if (exportApi) {
      datosAExportar.push({}); 
      datosAExportar.push({ Plataforma: "--- PRESUPUESTO HISTÓRICO ---" });

      let tieneApi = false;
      const apiExportTotales = new Array(columns.length).fill("");
      columnasASumar.forEach(i => apiExportTotales[i] = 0);

      for (let i = 0; i < apiRows.length - 1; i++) {
        if (apiSelectedRows[i] && exportPlatforms[i]) { 
          tieneApi = true;
          let filaObj = { Plataforma: apiRows[i] };
          columns.forEach((columna, colIndex) => {
            filaObj[columna] = apiData[i]?.[colIndex] ?? "-";
            if (columnasASumar.includes(colIndex)) {
                apiExportTotales[colIndex] += Number(apiData[i]?.[colIndex] || 0);
            }
          });
          datosAExportar.push(filaObj);
        }
      }

      if (tieneApi) {
          let filaTotalesApi = { Plataforma: "Totales" };
          columns.forEach((columna, colIndex) => {
              filaTotalesApi[columna] = columnasASumar.includes(colIndex) ? apiExportTotales[colIndex] : "-";
          });
          datosAExportar.push(filaTotalesApi);
      }
    }

    descargarExcel(datosAExportar, excelFileName || "Presupuesto");
    setShowExcelModal(false);
  };

  // ---------- Filtros: en desktop van en dos columnas; en mobile, en el panel de FiltrosMobile ----------
  const nombrePais = typeof pais === 'string' ? pais : pais?.nombre;

  // Chip por cada valor distinto del inicial. La cuenta no va en el panel sino en la barra:
  // el panel desmonta su contenido al cerrarse y SelectorCliente tiene que estar montado
  // para aplicar la cuenta del presupuesto que se está editando.
  const chipsFiltros = [
    (provincia || (nombrePais && nombrePais !== 'Argentina')) && {
      clave: 'ubicacion',
      texto: municipio?.nombre || provincia?.nombre || nombrePais,
      limpiar: () => { setPais('Argentina'); setProvincia(''); setMunicipio(''); },
    },
    cantidadDeNotas > 1 && { clave: 'notas', texto: `${cantidadDeNotas} notas`, limpiar: () => setCantidadDeNotas(1) },
    alcancePorNota > 1 && { clave: 'alcance', texto: `Alcance: ${Number(alcancePorNota).toLocaleString('es-AR')}`, limpiar: () => setalcancePorNota(null) },
    rentabilidad != null && Number(rentabilidad) !== 65 && { clave: 'rentabilidad', texto: `Rentabilidad ${rentabilidad}%`, limpiar: () => setRentabilidad(65) },
    feeAgencia != null && Number(feeAgencia) !== 15 && { clave: 'fee', texto: `Fee ${feeAgencia}%`, limpiar: () => setFeeAgencia(15) },
  ].filter(Boolean);

  const botonExcel = (
    <button
        type='button'
        id='descargar-excel'
        className='btn btn-outline-secondary'
        title="Descargar presupuesto en Excel"
        onClick={() => setShowExcelModal(true)}
        >
        <i className="bi bi-download" aria-hidden="true"></i> Excel
    </button>
  );

  const selectorCuenta = (
    <SelectorCliente 
        key={datosEdicion ? datosEdicion.cliente_id : 'nuevo'} 
        incluirTodos={false} 
        clientePreseleccionado={datosEdicion ? datosEdicion.cliente_id : null}
    />
  );

  const campoCuenta = (
    <div className="nd-field-row mb-3">
      <span className="nd-field-row__label">Cuenta</span>
      {selectorCuenta}
    </div>
  );

  const campoUbicacion = (
    <ArbolDistribucion  
      TOKEN={TOKEN}
      pais={pais}
      provincia={provincia}
      municipio={municipio}
      onSetPais={(p) => setPais(p)}
      onSetProvincia={(p) => setProvincia(p)}
      onSetMunicipio={(m) => setMunicipio(m)}
    />
  );

  const poblacion = (
    <p className='calculadora__poblacion'>Población: <strong>{Number(poblacionEstimada?.poblacion || 0).toLocaleString('es-AR') || 0}</strong></p>
  );

  const camposCalculo = (
    <div className="dropdown p-0">
      <SelectorNumerosEnteros
        title="Cantidad de notas"
        start={1}
        end={20}
        selectedValue={cantidadDeNotas}
        onSelect={setCantidadDeNotas}
        onClear={() => setCantidadDeNotas(1)}
      /> 
      <InputNumerico
        title="Usuarios a alcanzar por nota"
        selectedValue={alcancePorNota}
        isPercentual={false}
        min={1}
        max={Number(poblacionEstimada?.poblacion || 0)}
        onSelect={setalcancePorNota}
        onClear={() => setalcancePorNota(1)}
        isDecimal={false}
      />
      <InputNumerico
        title="Rentabilidad"
        selectedValue={rentabilidad}
        isPercentual ={true}
        min={0}
        max={99.9}
        onSelect={setRentabilidad}
        onClear={() => setRentabilidad(null)}
        isDecimal={true}
      />
      <InputNumerico
        title="Fee Agencia"
        selectedValue={feeAgencia}
        isPercentual ={true}
        min={0}
        max={99.9}
        onSelect={setFeeAgencia}
        onClear={() => setFeeAgencia(null)}
        isDecimal={true}
      />
    </div>
  );

  return (
    <div>
      <div className='row miPerfilContainer soporteContainer mt-0 pt-0'>
        <div className='d-flex flex-wrap justify-content-between align-items-center gap-2 p-0'>
          <h3 id="saludo" className='headerTusNotas ml-0 p-0'>
            <i className="bi bi-bag-fill" aria-hidden="true" />
              {" Generador de presupuestos "}
          </h3>
          {/* Guarda el presupuesto principal; los alternativos tienen su botón en su tabla */}
          <button className="btn btn-primary" onClick={() => handleAbrirModalGuardar('principal')}>
            <i className="bi bi-folder-plus me-2" aria-hidden="true"></i>
            {datosEdicion ? 'Actualizar presupuesto' : 'Generar presupuesto'}
          </button>
        </div>
      </div>
      
      {/* FILTROS */}
      <div className='row miPerfilContainer soporteContainer mt-2 p-0 mb-3 calculadora__filtros'>
          {esMobile ? (
            <div className='calculadora__columna'>
              <FiltrosMobile
                buscador={selectorCuenta}
                chips={chipsFiltros}
                acciones={botonExcel}
              >
                {campoUbicacion}
                {camposCalculo}
              </FiltrosMobile>
              {poblacion}
            </div>
          ) : (
            <>
              <div className='calculadora__columna'>
                {campoCuenta}
                {campoUbicacion}
                {poblacion}
              </div>
              <div className='calculadora__columna'>
                {camposCalculo}
              </div>
            </>
          )}
        <div className="calculadora__presupuestos">

          {!esMobile && (
            <div className='d-flex flex-row justify-content-end mb-2'>
              {botonExcel}
            </div>
          )}

          {/* PRESUPUESTO PRINCIPAL */}
          <TablasPorPresupuesto
              id="principal"
              titulo="Presupuesto por Plataformas"
              poblacionEstimada={poblacionEstimada}
              alcancePorNota={alcancePorNota}
              cantidadDeNotas={cantidadDeNotas}
              rentabilidad={rentabilidad}
              feeAgencia={feeAgencia}
              onDataUpdate={handleUpdateDatos}
              datosEdicion={datosEdicion}
          />

          {/* PRESUPUESTOS EXTRAS */}
          {calculadorasExtras.map(calc => (
             <TablasPorPresupuesto
                key={calc.id}
                id={calc.id}
                titulo={`Presupuesto Alternativo #${calc.id}`}
                onEliminar={eliminarCalculadora}
                poblacionEstimada={poblacionEstimada}
                alcancePorNota={alcancePorNota}
                cantidadDeNotas={cantidadDeNotas}
                rentabilidad={rentabilidad}
                feeAgencia={feeAgencia}
                onDataUpdate={handleUpdateDatos}
                onGuardar={handleAbrirModalGuardar}
                textoGuardar={datosEdicion ? 'Actualizar presupuesto' : 'Generar presupuesto'}
             />
          ))}

          <div className="mt-4 mb-5 text-center border-bottom pb-4">
            <button className="btn btn-outline-primary" onClick={agregarCalculadora}>
               <i className="bi bi-plus-circle" aria-hidden="true"></i> Agregar Presupuesto Alternativo
            </button>
          </div>

          {/* TABLA CON CPM HISTÓRICO */}
          <h2>Presupuesto Histórico</h2>
          <TablaReadOnly
            columns={columns} 
            rows={apiRows}
            data={apiData}
            selectedRows={apiSelectedRows}
            onToggleRow={toggleApiRow}
            editableColumns={apiEditableColumns} 
            tableOverrides={{}} 
            onCellChange={() => {}} 
            currencyColumns={currencyColumns}
            highlightedTotalColumns={highlightedTotalColumns}
          />
        </div>
      </div>

      {/* Modal de Guardar Presupuesto */}
      {showGuardarModal && (
        <div className="modal fade show d-block nd-bg-overlay" tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  {datosEdicion ? "Actualizar presupuesto" : "Generar presupuesto"}
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowGuardarModal(false)}></button>
              </div>
              <div className="modal-body">
                <div className="mb-2 text-muted small">
                  Cliente seleccionado: <strong className="text-dark">{NOMBRE_CLIENTE}</strong>
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold">Nombre:</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="Ej: Presupuesto Campaña..."
                    value={nombrePresupuesto} 
                    onChange={(e) => setNombrePresupuesto(e.target.value)} 
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button 
                  className="btn btn-secondary" 
                  onClick={() => setShowGuardarModal(false)}
                  disabled={guardandoPresupuesto}
                >
                  Cancelar
                </button>
                <button 
                  className="btn btn-primary" 
                  onClick={confirmarGuardarPresupuesto}
                  disabled={guardandoPresupuesto || !nombrePresupuesto.trim()}
                >
                  {guardandoPresupuesto 
                    ? (datosEdicion ? "Actualizando..." : "Guardando...") 
                    : (datosEdicion ? "Actualizar" : "Generar")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Descargar Excel */}
      {showExcelModal && (
        <div className="modal fade show d-block nd-bg-overlay" tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Descargar Presupuesto</h5>
                <button type="button" className="btn-close" onClick={() => setShowExcelModal(false)}></button>
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label fw-bold">Nombre del archivo:</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={excelFileName} 
                    onChange={(e) => setExcelFileName(e.target.value)} 
                  />
                </div>
                
                <label className="form-label mb-2 fw-bold mt-2">Seleccione las plataformas a incluir:</label>
                {rows.slice(0, -1).map((plataforma, index) => (
                  <div className="form-check calculadora__opcion" key={index}>
                    <input
                      type="checkbox"
                      className="form-check-input calculadora__check"
                      id={`export-check-${index}`}
                      checked={exportPlatforms[index]} 
                      onChange={() => {
                        setExportPlatforms(prev => {
                            const copy = [...prev];
                            copy[index] = !copy[index];
                            return copy;
                        });
                      }}
                    />
                    <label className="form-check-label" htmlFor={`export-check-${index}`}>
                      {plataforma}
                    </label>
                  </div>
                ))}
                
                <div className="form-check calculadora__opcion">
                  <input
                    type="checkbox"
                    className="form-check-input calculadora__check"
                    id="export-check-search"
                    checked={exportSearch} 
                    onChange={() => setExportSearch(!exportSearch)}
                  />
                  <label className="form-check-label" htmlFor="export-check-search">
                    Search
                  </label>
                </div>

                <div className="form-check calculadora__opcion mt-3 border-top pt-3">
                  <input
                    type="checkbox"
                    className="form-check-input calculadora__check"
                    id="check-api-export"
                    checked={exportApi} 
                    onChange={() => setExportApi(!exportApi)}
                  />
                  <label className="form-check-label fw-bold" htmlFor="check-api-export">
                    Incluir Presupuesto Histórico
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setShowExcelModal(false)}>Cancelar</button>
                <button className="btn btn-primary" onClick={confirmarDescargaExcel}>Descargar XLSX</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} />
    </div>
  );
};

export default CalculadoraDeVentas;