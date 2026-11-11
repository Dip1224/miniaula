import { crearApp } from './app.js';
import { cargarConfig } from './config/index.js';
import { crearConexion } from './db/sequelize.js';

function cargarConfigOSalir() {
  try {
    return cargarConfig();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

const config = cargarConfigOSalir();
const { modelos } = crearConexion(config.baseDatosUrl);
const app = crearApp(config, { modelos });

app.listen(config.puerto, (error) => {
  if (error) {
    console.error(`No se pudo abrir el puerto ${config.puerto}: ${error.message}`);
    process.exit(1);
  }
  console.log(`API escuchando en el puerto ${config.puerto}`);
});
