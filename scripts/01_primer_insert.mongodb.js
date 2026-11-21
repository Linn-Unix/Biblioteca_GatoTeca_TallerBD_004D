// =====================================================================
// EP3 - MongoDB Atlas | Biblioteca GatoTeca
// Script 01: coleccion oficial "gatos" con validacion $jsonSchema.
//
// Objetivo:
//   Crear la coleccion "gatos" con el esquema oficial obligatorio,
//   insertar un primer documento valido y comprobar la validacion
//   estricta configurada en MongoDB Atlas.
//
// Importante:
//   Ejecutar y capturar este script ANTES de correr el script 02,
//   porque el script 02 vuelve a crear la coleccion para dejar las
//   pruebas reproducibles.
// =====================================================================

use('gatoteca_db');

// ---------------------------------------------------------------------
// 0. ESQUEMA OFICIAL OBLIGATORIO
// Se elimina la coleccion anterior y se crea con validacion estricta.
// ---------------------------------------------------------------------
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

// ---------------------------------------------------------------------
// 1. CREATE: primer gato registrado en la biblioteca.
// El _id es entero porque asi lo exige el esquema oficial.
// ---------------------------------------------------------------------
db.gatos.insertOne({
  _id: 1,
  nombre: 'Milo',
  raza: 'Mestizo',
  sexo: 'M',
  fecha_nacimiento: new Date('2020-03-15T00:00:00-03:00'),
  fecha_llegada: new Date('2021-06-10T00:00:00-03:00'),
  estado_biblioteca: 'ACTIVO',
  personalidad: ['tranquilo', 'sociable', 'explorador'],

  alimentacion_config: {
    porciones_diarias_max: 3,
    alimentos_prohibidos: ['chocolate', 'cebolla']
  },

  salud: {
    esterilizado: true,
    alergias: ['polvo'],
    patologias: [
      {
        tipo: 'CRONICA',
        nombre: 'Enfermedad renal leve',
        fecha: new Date('2025-01-20T00:00:00-03:00'),
        estado: 'CONTROLADA'
      }
    ]
  }
});

// ---------------------------------------------------------------------
// 2. READ de comprobacion: muestra el gato recien insertado.
// ---------------------------------------------------------------------
db.gatos.find({ _id: 1 });
