// =====================================================================
// EP3 - MongoDB Atlas | Biblioteca GatoTeca
// Script 02: CRUD completo sobre la coleccion oficial "gatos".
//
// Requisitos cubiertos:
//   - Esquema oficial con validacion $jsonSchema estricta.
//   - 12 documentos iniciales con estados, razas, sexos, edades, alimentacion,
//     personalidad y salud variadas.
//   - Consultas con rangos, operadores de arreglos, notacion punto,
//     operador logico, proyeccion, ordenamiento, limite y distinct.
//   - Actualizaciones con $set, $inc y $push.
//   - Eliminacion puntual y masiva con condicion de negocio.
//
// Importante:
//   Este script vuelve a crear la coleccion para que las pruebas sean
//   reproducibles. Ejecutar y capturar primero el script 01 si se
//   necesita evidenciar el primer gato (Nana, _id: 1).
// =====================================================================

//Debe estar arriba de cada sentencia
use('gatoteca_db');

// =====================================================================
// 0. ESQUEMA OFICIAL OBLIGATORIO
// Se elimina la coleccion anterior y se crea con validacion estricta.
// =====================================================================
use('gatoteca_db');
db.gatos.drop();

db.createCollection("gatos", {
 validator: {
  $jsonSchema: {
   bsonType: "object",
   required: ["_id", "nombre", "raza", "sexo", "fecha_llegada", "estado_biblioteca", "alimentacion_config", "salud"],
   properties: {
    _id: { bsonType: "int" },
    nombre: { bsonType: "string" },
    raza: { bsonType: "string" },
    sexo: { enum: ["M", "H"] },
    fecha_nacimiento: { bsonType: "date" },
    fecha_llegada: { bsonType: "date" },
    estado_biblioteca: { enum: ["ACTIVO", "ADOPTADO", "FALLECIDO"] },
    personalidad: { bsonType: "array", items: { bsonType: "string" } },

    alimentacion_config: {
     bsonType: "object",
     required: ["porciones_diarias_max"],
     properties: {
      porciones_diarias_max: { bsonType: "int", minimum: 1, maximum: 5 },
      alimentos_prohibidos: { bsonType: "array", items: { bsonType: "string" } }
     }
    },

    salud: {
     bsonType: "object",
     required: ["esterilizado"],
     properties: {
      esterilizado: { bsonType: "bool" },
      alergias: { bsonType: "array", items: { bsonType: "string" } },
      patologias: {
       bsonType: "array",
       items: {
        bsonType: "object",
        required: ["tipo", "nombre", "fecha", "estado"],
        properties: {
         tipo: { enum: ["LESION", "INFECCION", "CRONICA"] },
         nombre: { bsonType: "string" },
         fecha: { bsonType: "date" },
         estado: { enum: ["ACTIVA", "CONTROLADA", "RESUELTA"] }
        }
       }
      }
     }
    }
   }
  }
 },
 validationLevel: "strict",
 validationAction: "error"
});

// =====================================================================
// 1. CREATE
// =====================================================================

// ---------------------------------------------------------------------
// 1.1 insertOne: primer gato del lote.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.insertOne({
  _id: 1, nombre: 'Nana', raza: 'Mestizo', sexo: 'H', color: 'Atigrado con Blanco',
  fecha_nacimiento: new Date('2019-03-12T00:00:00Z'), fecha_llegada: new Date('2021-05-01T00:00:00Z'),
  estado_biblioteca: 'ACTIVO', personalidad: ['dominante', 'tranquila', 'sociable'],
  caracteristicas_fisicas: { peso_actual_kg: 4.2 },
  alimentacion_config: { alimentos_prohibidos: ['Pollo'], porciones_diarias_max: 3 },
  salud: { esterilizado: true, alergias: ['Pollo'], patologias: [] }
});

// ---------------------------------------------------------------------
// 1.2 insertMany: lote variado de 11 gatos adicionales.
// Total inicial de la coleccion: 12 documentos.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.insertMany([
  { _id: 2, nombre: 'Trex', raza: 'Mestizo', sexo: 'M', color: 'Blanco', fecha_nacimiento: new Date('2020-07-22T00:00:00Z'), fecha_llegada: new Date('2021-05-01T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['juguetona', 'curiosa'], caracteristicas_fisicas: { peso_actual_kg: 5.1 }, alimentacion_config: { porciones_diarias_max: 4 }, salud: { esterilizado: true, alergias: [], patologias: [{ tipo: 'LESION', nombre: 'Herida en pata', fecha: new Date('2026-11-02T00:00:00Z'), tratamiento: 'Reposo', estado: 'ACTIVA' }] } },
  { _id: 3, nombre: 'Amira', raza: 'Mestizo', sexo: 'H', color: 'Negro con Blanco', fecha_nacimiento: new Date('2022-11-02T00:00:00Z'), fecha_llegada: new Date('2023-08-15T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['independiente'], caracteristicas_fisicas: { peso_actual_kg: 3.8 }, alimentacion_config: { porciones_diarias_max: 3 }, salud: { esterilizado: true, alergias: [], patologias: [] } },
  { _id: 4, nombre: 'Pandora', raza: 'Mestizo', sexo: 'H', color: 'Carey Negro', fecha_nacimiento: new Date('2021-01-30T00:00:00Z'), fecha_llegada: new Date('2022-02-10T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['vocal', 'cari?osa', 'pide comida a todos'], caracteristicas_fisicas: { peso_actual_kg: 4.5 }, alimentacion_config: { alimentos_prohibidos: ['Barrita Cremosa'], porciones_diarias_max: 2 }, salud: { esterilizado: true, alergias: [], patologias: [] } },
  { _id: 5, nombre: 'Naruto', raza: 'Azul Ruso', sexo: 'M', color: 'Blanco', fecha_nacimiento: new Date('2020-04-18T00:00:00Z'), fecha_llegada: new Date('2022-06-20T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['hiperactivo', 'saltarin'], caracteristicas_fisicas: { peso_actual_kg: 4.9 }, alimentacion_config: { porciones_diarias_max: 4 }, salud: { esterilizado: true, patologias: [{ tipo: 'LESION', nombre: 'Esguince pata delantera derecha', fecha: new Date('2026-11-01T00:00:00Z'), tratamiento: 'Reposo y meloxicam', estado: 'ACTIVA' }] } },
  { _id: 6, nombre: 'Huachimingo', apodos: ['Huachi'], raza: 'Mestizo', sexo: 'M', color: 'Negro', fecha_nacimiento: new Date('2022-09-05T00:00:00Z'), fecha_llegada: new Date('2023-01-12T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['regalon', 'ronroneador', 'se sienta en los libros'], caracteristicas_fisicas: { peso_actual_kg: 5.4 }, alimentacion_config: { porciones_diarias_max: 4 }, salud: { esterilizado: true, patologias: [] } },
  { _id: 7, nombre: 'Molly', raza: 'Mestizo', sexo: 'H', color: 'Americano', fecha_nacimiento: new Date('2021-06-14T00:00:00Z'), fecha_llegada: new Date('2023-03-03T00:00:00Z'), estado_biblioteca: 'ADOPTADO', personalidad: ['tranquila', 'muy docil'], caracteristicas_fisicas: { peso_actual_kg: 3.9 }, alimentacion_config: { porciones_diarias_max: 3 }, salud: { esterilizado: true, patologias: [] }, observaciones: 'Adoptada por socia frecuente en agosto 2026.' },
  { _id: 8, nombre: 'Canela', raza: 'Siames', sexo: 'H', color: 'Tricolor', fecha_nacimiento: new Date('2022-02-27T00:00:00Z'), fecha_llegada: new Date('2023-07-19T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['observadora', 'territorial'], caracteristicas_fisicas: { peso_actual_kg: 3.7 }, alimentacion_config: { alimentos_prohibidos: ['Pate de Pollo'], porciones_diarias_max: 3 }, salud: { esterilizado: true, alergias: ['Pollo'], patologias: [] } },
  { _id: 9, nombre: 'Morocha', raza: 'Maine Coon', sexo: 'H', color: 'Azul Ruso', fecha_nacimiento: new Date('2019-12-01T00:00:00Z'), fecha_llegada: new Date('2023-10-08T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['majestuosa', 'calmada', 'amigable con ni?os'], caracteristicas_fisicas: { peso_actual_kg: 6.3 }, alimentacion_config: { porciones_diarias_max: 5 }, salud: { esterilizado: true, patologias: [{ tipo: 'CRONICA', nombre: 'Displasia leve de cadera', fecha: new Date('2024-11-10T00:00:00Z'), tratamiento: 'Condroprotectores', estado: 'CONTROLADA' }] } },
  { _id: 10, nombre: 'Maki', raza: 'Persa', sexo: 'H', color: 'Carey Gris', fecha_nacimiento: new Date('2023-04-10T00:00:00Z'), fecha_llegada: new Date('2024-01-25T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['dormilona', 'perezosa'], caracteristicas_fisicas: { peso_actual_kg: 4.0 }, alimentacion_config: { dieta_especial: 'Control bolas de pelo', porciones_diarias_max: 3 }, salud: { esterilizado: true, patologias: [{ tipo: 'INFECCION', nombre: 'Dermatitis f?ngica', fecha: new Date('2025-09-02T00:00:00Z'), tratamiento: 'Ba?os medicados', estado: 'RESUELTA' }] } },
  { _id: 11, nombre: 'Cortazar', raza: 'British Shorthair', sexo: 'M', color: 'Blanco y negro', fecha_nacimiento: new Date('2022-08-19T00:00:00Z'), fecha_llegada: new Date('2024-05-30T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['intelectual', 'duerme en la seccion de novela'], caracteristicas_fisicas: { peso_actual_kg: 5.6 }, alimentacion_config: { porciones_diarias_max: 4 }, salud: { esterilizado: true, patologias: [] } },
  { _id: 12, nombre: 'Jaspeao', raza: 'Bengali', sexo: 'H', color: 'Naranjo atigrado', fecha_nacimiento: new Date('2024-02-14T00:00:00Z'), fecha_llegada: new Date('2025-03-01T00:00:00Z'), estado_biblioteca: 'ACTIVO', personalidad: ['energetica', 'trepadora', 'juguetona'], caracteristicas_fisicas: { peso_actual_kg: 3.5 }, alimentacion_config: { porciones_diarias_max: 5 }, salud: { esterilizado: false, patologias: [] } }
]);

// =====================================================================
// 2. READ
// =====================================================================

// ---------------------------------------------------------------------
// 2.1 Rangos numéricos: porciones diarias entre 3 y 4.
// Esperado: _id 1, 2, 3, 5, 6, 7, 8, 10 y 11.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    'alimentacion_config.porciones_diarias_max': { $gte: 3, $lte: 4 }
  },
  {
    _id: 0,
    nombre: 1,
    raza: 1,
    'alimentacion_config.porciones_diarias_max': 1
  }
);

// ---------------------------------------------------------------------
// 2.2 Rangos numéricos: identificadores entre 2 y 5.
// Esperado: _id 2, 3, 4 y 5.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    _id: { $gte: 2, $lte: 5 }
  },
  {
    _id: 1,
    nombre: 1,
    estado_biblioteca: 1
  }
);

// ---------------------------------------------------------------------
// 2.3 Operador $in sobre el arreglo de personalidad.
// Esperado: _id 1, 2, 7 y 12.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    personalidad: { $in: ['sociable', 'juguetona', 'tranquila'] }
  },
  {
    _id: 0,
    nombre: 1,
    personalidad: 1
  }
);

// ---------------------------------------------------------------------
// 2.4 Operador $all: debe contener ambas etiquetas de personalidad.
// Esperado: _id 1 (Nana).
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    personalidad: { $all: ['dominante', 'tranquila'] }
  },
  {
    _id: 0,
    nombre: 1,
    personalidad: 1
  }
);

// ---------------------------------------------------------------------
// 2.5 Operador $nin: gatos sin las personalidades indicadas.
// Esperado: _id 3, 4, 5, 6, 8, 9, 10 y 11.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    personalidad: { $nin: ['sociable', 'juguetona', 'tranquila'] }
  },
  {
    _id: 0,
    nombre: 1,
    personalidad: 1
  }
);

// ---------------------------------------------------------------------
// 2.6 Notación punto sobre subdocumento y arreglo:
// gatos con alergia a Pollo.
// Esperado: _id 1 y 8.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    'salud.alergias': 'Pollo'
  },
  {
    _id: 0,
    nombre: 1,
    'alimentacion_config.alimentos_prohibidos': 1
  }
);

// ---------------------------------------------------------------------
// 2.7 Notación punto sobre arreglo de subdocumentos:
// gatos con alguna patología en estado ACTIVA.
// Esperado: _id 2 (Trex) y 5 (Naruto).
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    'salud.patologias.estado': 'ACTIVA'
  },
  {
    _id: 0,
    nombre: 1,
    'salud.patologias': 1
  }
);

// ---------------------------------------------------------------------
// 2.8 Operador lógico $or: gatos ADOPTADOS o no esterilizados.
// Esperado: _id 7 y 12.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {
    $or: [
      { estado_biblioteca: 'ADOPTADO' },
      { 'salud.esterilizado': false }
    ]
  },
  {
    _id: 0,
    nombre: 1,
    estado_biblioteca: 1,
    'salud.esterilizado': 1
  }
);

// ---------------------------------------------------------------------
// 2.9 Proyección sin _id + ordenamiento + límite.
// Muestra los 5 gatos con mayor cantidad de porciones diarias.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.find(
  {},
  {
    _id: 0,
    nombre: 1,
    raza: 1,
    estado_biblioteca: 1,
    'alimentacion_config.porciones_diarias_max': 1
  }
).sort({ 'alimentacion_config.porciones_diarias_max': -1, nombre: 1 }).limit(5);

// ---------------------------------------------------------------------
// 2.10 distinct: valores únicos de estado y raza.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.distinct('estado_biblioteca');
db.gatos.distinct('raza');

// =====================================================================
// 3. UPDATE
// =====================================================================

// ---------------------------------------------------------------------
// 3.1 updateOne con $set y $inc:
// Cortazar (_id: 11) pasa a ADOPTADO y sube de 4 a 5 porciones diarias.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.updateOne(
  { _id: 11 },
  {
    $set: { estado_biblioteca: 'ADOPTADO' },
    $inc: { 'alimentacion_config.porciones_diarias_max': 1 }
  }
);

// ---------------------------------------------------------------------
// 3.2 updateMany con $set y $push:
// A los gatos con alergia a Pollo se les agrega una dieta especial
// y una etiqueta de seguimiento en su personalidad.
// Esperado: 2 documentos modificados (_id 1 y 8).
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.updateMany(
  { 'salud.alergias': 'Pollo' },
  {
    $set: { 'alimentacion_config.dieta_especial': 'Sin pollo - Hipoalergenica' },
    $push: { personalidad: 'dieta_vigilada_2026' }
  }
);

// =====================================================================
// 4. DELETE
// =====================================================================

// ---------------------------------------------------------------------
// 4.1 deleteOne: elimina una ficha puntual por su _id.
// Maki (_id: 10), activo.
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.deleteOne({ _id: 10 });

// ---------------------------------------------------------------------
// 4.2 deleteMany: depura fichas de gatos adoptados sin patologías
// registradas. Esperado: 2 documentos eliminados
// (_id 7 y 11).
// ---------------------------------------------------------------------
use('gatoteca_db');
db.gatos.deleteMany({
  estado_biblioteca: 'ADOPTADO',
  'salud.patologias': { $size: 0 }
});

// =====================================================================
// 5. COMPROBACIÓN FINAL
// =====================================================================
use('gatoteca_db');
db.gatos.countDocuments({});
// Esperado: 9 documentos finales (12 iniciales menos 3 eliminados).

db.gatos.find(
  {},
  {
    _id: 1,
    nombre: 1,
    raza: 1,
    estado_biblioteca: 1,
    personalidad: 1,
    'salud.esterilizado': 1
  }
).sort({ _id: 1 });