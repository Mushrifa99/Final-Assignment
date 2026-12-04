
import mysql from "mysql2/promise";
import fs from "node:fs";

let pool: mysql.Pool | null = null;

export function db(): mysql.Pool {
  if (!pool) {
    let caCertificate: string | undefined;

    if (process.env.DB_SSL_CA) {
      caCertificate = process.env.DB_SSL_CA.replace(/\\n/g, "\n");
    } else if (process.env.DB_SSL_CA_PATH) {
      caCertificate = fs.readFileSync(
        process.env.DB_SSL_CA_PATH,
        "utf8"
      );
    }

    if (!caCertificate) {
      throw new Error("Missing TiDB SSL certificate");
    }

    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 4000),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || "greenmarket",

      ssl: {
        ca: caCertificate,
        rejectUnauthorized: true,
      },

      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }

  return pool;
}
