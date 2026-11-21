// =====================================================================
// EP3 - MongoDB Atlas | Biblioteca GatoTeca
// Script 02: CRUD completo sobre la coleccion oficial "gatos".
//
// Requisitos cubiertos:
//   - Esquema oficial con validacion $jsonSchema estricta.
//   - 10 documentos con estados, razas, sexos, edades, alimentacion,
//     personalidad y salud variadas.
//   - Consultas con rangos, operadores de arreglos, notacion punto,
//     operador logico, proyeccion, ordenamiento, limite y distinct.
//   - Actualizaciones con $set, $inc y $push.
//   - Eliminacion puntual y masiva con condicion de negocio.
//
// Importante:
//   Este script vuelve a crear la coleccion para que las pruebas sean
//   reproducibles. Ejecutar y capturar primero el script 01 si se
//   necesita evidenciar el primer gato (Milo, _id: 1).
// =====================================================================

use('gatoteca_db');

// =====================================================================
// 0. ESQUEMA OFICIAL OBLIGATORIO
// Se elimina la coleccion anterior y se crea con validacion estricta.
// =====================================================================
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
// 1.2 insertMany: lote variado de 9 gatos adicionales.
// Total de la coleccion: 10 documentos.
// ---------------------------------------------------------------------
db.gatos.insertMany([
  {
    _id: 2,
    nombre: 'Luna',
    raza: 'Siamés',
    sexo: 'H',
    fecha_nacimiento: new Date('2019-11-02T00:00:00-03:00'),
    fecha_llegada: new Date('2020-01-15T00:00:00-03:00'),
    estado_biblioteca: 'ACTIVO',
    personalidad: ['curiosa', 'juguetona'],
    alimentacion_config: {
      porciones_diarias_max: 4,
      alimentos_prohibidos: ['lacteos']
    },
    salud: {
      esterilizado: true,
      alergias: [],
      patologias: []
    }
  },
  {
    _id: 3,
    nombre: 'Tom',
    raza: 'Naranja',
    sexo: 'M',
    fecha_nacimiento: new Date('2022-01-20T00:00:00-03:00'),
    fecha_llegada: new Date('2022-04-05T00:00:00-03:00'),
    estado_biblioteca: 'ADOPTADO',
    personalidad: ['jugueton', 'sociable'],
    alimentacion_config: {
      porciones_diarias_max: 3,
      alimentos_prohibidos: []
    },
    salud: {
      esterilizado: true,
      alergias: [],
      patologias: []
    }
  },
  {
    _id: 4,
    nombre: 'Nala',
    raza: 'Mestizo',
    sexo: 'H',
    fecha_nacimiento: new Date('2018-07-14T00:00:00-03:00'),
    fecha_llegada: new Date('2019-02-11T00:00:00-03:00'),
    estado_biblioteca: 'ACTIVO',
    personalidad: ['dominante', 'independiente'],
    alimentacion_config: {
      porciones_diarias_max: 5,
      alimentos_prohibidos: ['atun']
    },
    salud: {
      esterilizado: true,
      alergias: ['pollo'],
      patologias: [
        {
          tipo: 'LESION',
          nombre: 'Fractura de pata',
          fecha: new Date('2024-08-10T00:00:00-03:00'),
          estado: 'RESUELTA'
        }
      ]
    }
  },
  {
    _id: 5,
    nombre: 'Simba',
    raza: 'Bengalí',
    sexo: 'M',
    fecha_nacimiento: new Date('2021-05-09T00:00:00-03:00'),
    fecha_llegada: new Date('2021-09-01T00:00:00-03:00'),
    estado_biblioteca: 'ACTIVO',
    personalidad: ['energetico', 'explorador'],
    alimentacion_config: {
      porciones_diarias_max: 4,
      alimentos_prohibidos: ['huesos']
    },
    salud: {
      esterilizado: false,
      alergias: [],
      patologias: []
    }
  },
  {
    _id: 6,
    nombre: 'Cleo',
    raza: 'Persa',
    sexo: 'H',
    fecha_nacimiento: new Date('2017-02-28T00:00:00-03:00'),
    fecha_llegada: new Date('2018-03-12T00:00:00-03:00'),
    estado_biblioteca: 'FALLECIDO',
    personalidad: ['tranquila', 'reservada'],
    alimentacion_config: {
      porciones_diarias_max: 2,
      alimentos_prohibidos: ['pescado']
    },
    salud: {
      esterilizado: true,
      alergias: [],
      patologias: [
        {
          tipo: 'CRONICA',
          nombre: 'Insuficiencia cardiaca',
          fecha: new Date('2025-06-15T00:00:00-03:00'),
          estado: 'ACTIVA'
        }
      ]
    }
  },
  {
    _id: 7,
    nombre: 'Max',
    raza: 'Mestizo',
    sexo: 'M',
    fecha_nacimiento: new Date('2023-03-10T00:00:00-03:00'),
    fecha_llegada: new Date('2023-05-20T00:00:00-03:00'),
    estado_biblioteca: 'ACTIVO',
    personalidad: ['jugueton', 'sociable'],
    alimentacion_config: {
      porciones_diarias_max: 2,
      alimentos_prohibidos: []
    },
    salud: {
      esterilizado: false,
      alergias: [],
      patologias: []
    }
  },
  {
    _id: 8,
    nombre: 'Bella',
    raza: 'Angora',
    sexo: 'H',
    fecha_nacimiento: new Date('2020-09-18T00:00:00-03:00'),
    fecha_llegada: new Date('2021-01-08T00:00:00-03:00'),
    estado_biblioteca: 'ADOPTADO',
    personalidad: ['tranquila', 'sociable'],
    alimentacion_config: {
      porciones_diarias_max: 3,
      alimentos_prohibidos: ['chocolate']
    },
    salud: {
      esterilizado: true,
      alergias: [],
      patologias: []
    }
  },
  {
    _id: 9,
    nombre: 'Rocky',
    raza: 'Mestizo',
    sexo: 'M',
    fecha_nacimiento: new Date('2019-12-05T00:00:00-03:00'),
    fecha_llegada: new Date('2020-06-30T00:00:00-03:00'),
    estado_biblioteca: 'FALLECIDO',
    personalidad: ['independiente', 'explorador'],
    alimentacion_config: {
      porciones_diarias_max: 3,
      alimentos_prohibidos: []
    },
    salud: {
      esterilizado: true,
      alergias: [],
      patologias: [
        {
          tipo: 'INFECCION',
          nombre: 'Infección respiratoria',
          fecha: new Date('2024-11-01T00:00:00-03:00'),
          estado: 'RESUELTA'
        }
      ]
    }
  },
  {
    _id: 10,
    nombre: 'Kiara',
    raza: 'Siamés',
    sexo: 'H',
    fecha_nacimiento: new Date('2022-08-22T00:00:00-03:00'),
    fecha_llegada: new Date('2023-01-14T00:00:00-03:00'),
    estado_biblioteca: 'ACTIVO',
    personalidad: ['curiosa', 'juguetona'],
    alimentacion_config: {
      porciones_diarias_max: 5,
      alimentos_prohibidos: ['lacteos', 'cebolla']
    },
    salud: {
      esterilizado: true,
      alergias: ['polvo'],
      patologias: []
    }
  }
]);

// =====================================================================
// 2. READ
// =====================================================================

// ---------------------------------------------------------------------
// 2.1 Rangos numéricos: porciones diarias entre 3 y 4.
// Esperado: _id 1, 2, 3, 5, 8 y 9.
// ---------------------------------------------------------------------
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
// Esperado: _id 1, 3, 7 y 8.
// ---------------------------------------------------------------------
db.gatos.find(
  {
    personalidad: { $in: ['sociable', 'jugueton'] }
  },
  {
    _id: 0,
    nombre: 1,
    personalidad: 1
  }
);

// ---------------------------------------------------------------------
// 2.4 Operador $all: debe contener ambas etiquetas de personalidad.
// Esperado: _id 1 (Milo).
// ---------------------------------------------------------------------
db.gatos.find(
  {
    personalidad: { $all: ['tranquilo', 'sociable'] }
  },
  {
    _id: 0,
    nombre: 1,
    personalidad: 1
  }
);

// ---------------------------------------------------------------------
// 2.5 Operador $nin: gatos sin las personalidades indicadas.
// Esperado: _id 2, 4, 5, 6, 9 y 10.
// ---------------------------------------------------------------------
db.gatos.find(
  {
    personalidad: { $nin: ['sociable', 'jugueton'] }
  },
  {
    _id: 0,
    nombre: 1,
    personalidad: 1
  }
);

// ---------------------------------------------------------------------
// 2.6 Notación punto sobre subdocumento y arreglo:
// gatos con chocolate entre sus alimentos prohibidos.
// Esperado: _id 1 y 8.
// ---------------------------------------------------------------------
db.gatos.find(
  {
    'alimentacion_config.alimentos_prohibidos': 'chocolate'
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
// Esperado: _id 6 (Cleo).
// ---------------------------------------------------------------------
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
// 2.8 Operador lógico $or: gatos ACTIVOS o no esterilizados.
// Esperado: _id 1, 2, 4, 5, 7 y 10.
// ---------------------------------------------------------------------
db.gatos.find(
  {
    $or: [
      { estado_biblioteca: 'ACTIVO' },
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
db.gatos.distinct('estado_biblioteca');
db.gatos.distinct('raza');

// =====================================================================
// 3. UPDATE
// =====================================================================

// ---------------------------------------------------------------------
// 3.1 updateOne con $set y $inc:
// Simba (_id: 5) pasa a ADOPTADO y sube de 4 a 5 porciones diarias.
// ---------------------------------------------------------------------
db.gatos.updateOne(
  { _id: 5 },
  {
    $set: { estado_biblioteca: 'ADOPTADO' },
    $inc: { 'alimentacion_config.porciones_diarias_max': 1 }
  }
);

// ---------------------------------------------------------------------
// 3.2 updateMany con $set y $push:
// A todos los gatos con personalidad "sociable" se les confirma la
// esterilización y se les agrega la etiqueta de campaña de adopción.
// Esperado: 4 documentos modificados (_id 1, 3, 7 y 8).
// ---------------------------------------------------------------------
db.gatos.updateMany(
  { personalidad: 'sociable' },
  {
    $set: { 'salud.esterilizado': true },
    $push: { personalidad: 'campana_adopcion_2026' }
  }
);

// =====================================================================
// 4. DELETE
// =====================================================================

// ---------------------------------------------------------------------
// 4.1 deleteOne: elimina una ficha puntual por su _id.
// Rocky (_id: 9), fallecido.
// ---------------------------------------------------------------------
db.gatos.deleteOne({ _id: 9 });

// ---------------------------------------------------------------------
// 4.2 deleteMany: depura fichas de gatos adoptados sin patologías
// registradas. Esperado: 3 documentos eliminados
// (_id 3, 5 y 8).
// ---------------------------------------------------------------------
db.gatos.deleteMany({
  estado_biblioteca: 'ADOPTADO',
  'salud.patologias': { $size: 0 }
});

// =====================================================================
// 5. COMPROBACIÓN FINAL
// =====================================================================
db.gatos.countDocuments({});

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
