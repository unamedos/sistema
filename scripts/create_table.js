const mysql = require('mysql2/promise');
require('dotenv').config();

(async function(){
  const config = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || '',
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
    connectTimeout: 10000
  };

  if (!config.database) {
    console.error('ERROR: DB_NAME is not set in environment (.env.local). Aborting.');
    process.exit(1);
  }

  let conn;
  try {
    conn = await mysql.createConnection(config);
    console.log('Conectado a MySQL en', config.host + ':' + config.port);

    const sql = `
    CREATE TABLE IF NOT EXISTS pagos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      telefono VARCHAR(50) NOT NULL,
      monto DECIMAL(15,2) NOT NULL,
      fecha_pago DATETIME NOT NULL,
      referencia_6_digitos VARCHAR(6) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;

    await conn.query(sql);
    console.log('Tabla `pagos` creada o ya existía.');
    process.exit(0);
  } catch (err) {
    console.error('Error creando tabla pagos:', err.message || err);
    process.exit(2);
  } finally {
    if (conn) await conn.end();
  }
})();
