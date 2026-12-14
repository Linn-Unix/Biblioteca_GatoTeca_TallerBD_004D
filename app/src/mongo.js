import { MongoClient, Int32, Double } from 'mongodb';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// El .env vive en la raiz del repositorio.
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

let clientPromise = null;
let ensuredPromise = null;
let cachedStatus = { value: null, at: 0 };

function dbName() {
  if (process.env.MONGODB_DB) return process.env.MONGODB_DB;
  try {
    const uri = process.env.MONGODB_URI || '';
    const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)/);
    if (match && match[1]) return match[1];
  } catch {
    /* usa el valor por defecto */
  }
  return 'gatoteca_db';
}

// Mismo esquema que scripts/03_ef_reportes_crud.mongodb.js.
const reporteSchema = {
  bsonType: 'object',
  required: [
    '_id',
    'gato',
    'periodo',
    'consumo',
    'estado_salud',
    'detalle_alimentaciones',
    'generado_en'
  ],
  properties: {
    _id: { bsonType: 'int', description: 'id_reporte de Oracle' },
    gato: {
      bsonType: 'object',
      required: ['id_gato', 'nombre', 'raza', 'sexo', 'estado_biblioteca'],
      properties: {
        id_gato: { bsonType: 'int' },
        nombre: { bsonType: 'string' },
        raza: { bsonType: 'string' },
        sexo: { enum: ['M', 'H'] },
        estado_biblioteca: { enum: ['ACTIVO', 'ADOPTADO', 'FALLECIDO'] }
      }
    },
    periodo: {
      bsonType: 'object',
      required: ['inicio', 'fin'],
      properties: {
        inicio: { bsonType: 'date' },
        fin: { bsonType: 'date' }
      }
    },
    consumo: {
      bsonType: 'object',
      required: [
        'total_porciones',
        'total_gastado',
        'num_alimentaciones',
        'promedio_por_visita'
      ],
      properties: {
        total_porciones: { bsonType: 'int', minimum: 0 },
        total_gastado: { bsonType: 'number', minimum: 0 },
        num_alimentaciones: { bsonType: 'int', minimum: 0 },
        promedio_por_visita: { bsonType: 'number', minimum: 0 }
      }
    },
    estado_salud: { enum: ['SIN_DATOS', 'SANO', 'EN_TRATAMIENTO', 'CRONICO'] },
    detalle_alimentaciones: {
      bsonType: 'array',
      items: {
        bsonType: 'object',
        required: ['fecha', 'alimento', 'cantidad', 'precio', 'subtotal'],
        properties: {
          fecha: { bsonType: 'date' },
          alimento: { bsonType: 'string' },
          cantidad: { bsonType: 'int', minimum: 1 },
          precio: { bsonType: 'number', minimum: 0 },
          subtotal: { bsonType: 'number', minimum: 0 }
        }
      }
    },
    generado_en: { bsonType: 'date' },
    sincronizado: { bsonType: 'bool' }
  }
};

export function getClient() {
  if (!clientPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      return Promise.reject(new Error('Falta MONGODB_URI en el archivo .env'));
    }
    clientPromise = MongoClient.connect(uri, {
      serverSelectionTimeoutMS: 8000
    }).catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

export async function getDb() {
  const client = await getClient();
  return client.db(dbName());
}

async function ensureSchema(db) {
  const exists = await db.listCollections({ name: 'reportes_consumo' }).toArray();
  if (exists.length === 0) {
    await db.createCollection('reportes_consumo', {
      validator: { $jsonSchema: reporteSchema },
      validationLevel: 'strict',
      validationAction: 'error'
    });
  }
  const col = db.collection('reportes_consumo');
  await col.createIndex(
    { 'gato.id_gato': 1, 'periodo.inicio': 1, 'periodo.fin': 1 },
    { unique: true, name: 'uq_gato_periodo' }
  );
  await col.createIndex({ estado_salud: 1 }, { name: 'ix_estado_salud' });
  await col.createIndex({ 'gato.raza': 1 }, { name: 'ix_raza' });
  return col;
}

export async function getReportes() {
  const db = await getDb();
  if (!ensuredPromise) {
    ensuredPromise = ensureSchema(db).catch((err) => {
      ensuredPromise = null;
      throw err;
    });
  }
  await ensuredPromise;
  return db.collection('reportes_consumo');
}

export async function mongoStatus() {
  const now = Date.now();
  if (cachedStatus.at && now - cachedStatus.at < 15000) {
    return cachedStatus.value;
  }
  try {
    const client = await getClient();
    await client.db(dbName()).command({ ping: 1 });
    cachedStatus = { value: true, at: now };
  } catch {
    cachedStatus = { value: false, at: now };
  }
  return cachedStatus.value;
}

export { Int32, Double };

export function mongoError(err) {
  if (err && err.code === 11000) {
    return {
      status: 409,
      message:
        'Ya existe un documento para ese gato en el mismo periodo (indice unico uq_gato_periodo).'
    };
  }
  return {
    status: 500,
    message: `MongoDB: ${err?.message || 'error desconocido'}`
  };
}
