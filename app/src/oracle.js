import oracledb from 'oracledb';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

// Thin mode: no requiere Oracle Instant Client.
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsString = [oracledb.CLOB];
oracledb.autoCommit = false;

let poolPromise = null;

function poolConfig() {
  return {
    user: process.env.ORACLE_USER || 'GatoTecaDeveloper',
    password: process.env.ORACLE_PASSWORD || 'GatoTeca2026',
    connectString: process.env.ORACLE_CONNECT_STRING || 'localhost:1521/XEPDB1',
    poolMin: 1,
    poolMax: 10,
    poolIncrement: 1,
    poolTimeout: 60
  };
}

export function getPool() {
  if (!poolPromise) {
    poolPromise = oracledb.createPool(poolConfig()).catch((err) => {
      poolPromise = null;
      throw err;
    });
  }
  return poolPromise;
}

function normalize(rows) {
  return (rows || []).map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]))
  );
}

export async function all(sql, binds = {}) {
  const pool = await getPool();
  const conn = await pool.getConnection();
  try {
    const result = await conn.execute(sql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT
    });
    return normalize(result.rows);
  } finally {
    await conn.close();
  }
}

export async function one(sql, binds = {}) {
  const rows = await all(sql, binds);
  return rows[0] || null;
}

export async function transaction(fn) {
  const pool = await getPool();
  const conn = await pool.getConnection();
  try {
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      /* sin conexion no hay nada que revertir */
    }
    throw err;
  } finally {
    await conn.close();
  }
}

export async function call(plsql, binds = {}) {
  return transaction(async (conn) => {
    const result = await conn.execute(plsql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT
    });
    return result;
  });
}

/**
 * Ejecuta un bloque PL/SQL y devuelve el CURRVAL de una secuencia en la
 * MISMA sesion (CURRVAL es por sesion, no se puede consultar desde otra
 * conexion del pool).
 */
export async function callReturning(plsql, binds, sequence) {
  return transaction(async (conn) => {
    await conn.execute(plsql, binds);
    const result = await conn.execute(
      `SELECT ${sequence}.CURRVAL AS id FROM dual`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    const row = result.rows[0] || {};
    return row.ID ?? row.id;
  });
}

/**
 * Ejecuta un bloque PL/SQL que escribe con DBMS_OUTPUT y devuelve las lineas.
 * Se usa para exponer resultados de un VARRAY (tipo PL/SQL) al frontend.
 */
export async function callWithOutput(plsql, binds = {}) {
  const pool = await getPool();
  const conn = await pool.getConnection();
  const lines = [];
  try {
    await conn.execute('BEGIN DBMS_OUTPUT.ENABLE(NULL); END;');
    await conn.execute(plsql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });

    for (;;) {
      const r = await conn.execute(
        'BEGIN DBMS_OUTPUT.GET_LINE(:line, :status); END;',
        {
          line: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 4000 },
          status: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
        }
      );
      if (r.outBinds.status !== 0) break;
      lines.push(r.outBinds.line);
    }
  } finally {
    await conn.close();
  }
  return lines;
}

export function dbError(err) {
  const raw = String(err?.message || 'Error de base de datos');
  const message = raw.replace(/^ORA-\d+:\s*/, '').replace(/\nORA-\d+.*$/s, '');
  return {
    status: err?.errorNum ? 400 : 500,
    code: err?.errorNum || null,
    message
  };
}
