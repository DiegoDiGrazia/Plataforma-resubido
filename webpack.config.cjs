const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');
const webpack = require('webpack');
const fs = require('fs');

// Variables de build desde .env (no se versiona; ver .env.example). Una variable de entorno
// del sistema con el mismo nombre le gana al archivo. Solo se exponen al bundle las de
// VARIABLES_PUBLICAS: todo lo que entra al bundle lo puede leer cualquiera en el navegador.
const VARIABLES_PUBLICAS = ['GOOGLE_CLIENT_ID'];

const leerEnv = () => {
  const archivo = path.resolve(__dirname, '.env');
  if (!fs.existsSync(archivo)) return {};
  return Object.fromEntries(
    fs.readFileSync(archivo, 'utf8')
      .split(/\r?\n/)
      .map((linea) => linea.trim())
      .filter((linea) => linea && !linea.startsWith('#') && linea.includes('='))
      .map((linea) => {
        const i = linea.indexOf('=');
        return [linea.slice(0, i).trim(), linea.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, '$2')];
      })
  );
};

const env = { ...leerEnv(), ...process.env };

module.exports = {
  entry: './src/main.jsx', // Archivo de entrada principal
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'bundle.[contenthash].js', // Nombre único para el bundle
    publicPath: '/', // Para manejar rutas correctamente en React Router
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
        },
      },
      {
        test: /\.css$/,
        use: [
          'style-loader',
          {
            loader: 'css-loader',
            // Las url('/...') apuntan a /public (ej. fuentes Aeonik): se sirven tal cual
            options: { url: { filter: (url) => !url.startsWith('/') } },
          },
        ],
      },
      {
        test: /\.(png|jpg|jpeg|gif|svg)$/, // Soporte para imágenes
        type: 'asset/resource',
      },
    ],
  },
  resolve: {
    extensions: ['.js', '.jsx'],
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  plugins: [
    new webpack.DefinePlugin(Object.fromEntries(
      VARIABLES_PUBLICAS.map((nombre) => [`process.env.${nombre}`, JSON.stringify(env[nombre] || '')])
    )),
    new CleanWebpackPlugin(), // Limpia la carpeta dist en cada build
    new HtmlWebpackPlugin({
      template: './index.html', // Archivo base HTML
      inject: true,
    }),
  ],
  devServer: {
    historyApiFallback: true, // Permite manejar rutas en una SPA
    compress: true,
    hot: true,
    port: 4001, // Puerto para el servidor de desarrollo
    client: {
      overlay: {
        // No tapar la pantalla con errores de extensiones del navegador (no son de la app).
        // La función se serializa al navegador: tiene que ser autocontenida.
        runtimeErrors: (error) => {
          const stack = (error && error.stack) || '';
          return !/chrome-extension:\/\/|moz-extension:\/\/|safari-web-extension:\/\//.test(stack);
        },
      },
    },
    proxy: [
      {
        context: ['/services'],
        target: 'https://services.noticiasd.com',
        changeOrigin: true,
        pathRewrite: { '^/services': '' },
      },
      {
        context: ['/feed'],
        target: 'https://feed.noticiasd.com',
        changeOrigin: true,
        pathRewrite: { '^/feed': '' },
      },
      // Imágenes de las notas (portada, RRSS): en local static.noticiasd.com no permite
      // fetch desde localhost (CORS). Solo dev; en producción se usa la URL directa.
      {
        context: ['/static-img'],
        target: 'https://static.noticiasd.com',
        changeOrigin: true,
        pathRewrite: { '^/static-img': '' },
      },
      {
        context: [
          '/api',
          '/codigo_recuperacion',
          '/cambiar_clave',
          '/app_obtener_usuarios',
          '/app_obtener_notas',
          '/app_obtener_medios',
          '/app_obtener_categorias',
          '/reporte_descargarpdfwa',
          '/app_obtener_noticias',
          '/app_obtener_noticia',
          '/app_obtener_medios_noticia',
          '/app_obtener_impresiones_plataforma_noticia',
          '/app_obtener_listado_categorias',
          '/app_subir_nota',
          '/app_obtener_noticias_abm',
          '/app_obtener_clientes',
          '/app_obtener_provincias',
          '/app_obtener_municipios',
        ],
        target: 'https://panel.serviciosd.com/',
        changeOrigin: true,
      },
    ],
  },
  optimization: {
    minimize: true,
    minimizer: [
      new TerserPlugin({
        extractComments: false, // No extraer comentarios en producción
      }),
    ],
  },
  mode: "development", // Cambiar entre modos
};