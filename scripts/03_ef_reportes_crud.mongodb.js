// =====================================================================
// EF - MongoDB Atlas | Biblioteca GatoTeca
// Script 03: coleccion "reportes_consumo" + CRUD completo.
//
// Esta coleccion recibe el resultado del proceso PL/SQL
// pkg_reportes_gatoteca.sp_generar_reporte_consumo y de la cola
// sincronizacion_nosql. El documento es el mismo payload JSON que
// genera Oracle, con fechas convertidas a tipo Date y `_id` igual al
// id_reporte relacional para que la carga sea idempotente.
//
// Requisitos cubiertos:
//   - Coleccion con validacion $jsonSchema estricta.
//   - Indice unico por gato + periodo (idempotencia de la sincronizacion).
//   - CREATE con insertOne() e insertMany().
//   - READ con filtros, notacion punto, $elemMatch, $or y agregaciones.
//   - UPDATE con $set, $inc y updateMany().
//   - DELETE puntual y masivo.
//
// Ejecutar en un Playground de MongoDB for VS Code conectado a
// gatoteca_db. El script es reproducible: elimina y recrea la coleccion.
// =====================================================================

use('gatoteca_db');

// =====================================================================
// 0. ESQUEMA OFICIAL DE LA COLECCION
// Refleja el JSON que produce fn_json_perfil_gato / sp_generar_reporte_consumo.
// =====================================================================
db.reportes_consumo.drop();

db.createCollection("reportes_consumo", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "gato", "periodo", "consumo", "estado_salud", "detalle_alimentaciones", "generado_en"],
      properties: {
        _id: { bsonType: "int", description: "id_reporte de Oracle" },
        gato: {
          bsonType: "object",
          required: ["id_gato", "nombre", "raza", "sexo", "estado_biblioteca"],
          properties: {
            id_gato: { bsonType: "int" },
            nombre: { bsonType: "string" },
            raza: { bsonType: "string" },
            sexo: { enum: ["M", "H"] },
            estado_biblioteca: { enum: ["ACTIVO", "ADOPTADO", "FALLECIDO"] }
          }
        },
        periodo: {
          bsonType: "object",
          required: ["inicio", "fin"],
          properties: {
            inicio: { bsonType: "date" },
            fin: { bsonType: "date" }
          }
        },
        consumo: {
          bsonType: "object",
          required: ["total_porciones", "total_gastado", "num_alimentaciones", "promedio_por_visita"],
          properties: {
            total_porciones: { bsonType: "int", minimum: 0 },
            total_gastado: { bsonType: "number", minimum: 0 },
            num_alimentaciones: { bsonType: "int", minimum: 0 },
            promedio_por_visita: { bsonType: "number", minimum: 0 }
          }
        },
        estado_salud: { enum: ["SIN_DATOS", "SANO", "EN_TRATAMIENTO", "CRONICO"] },
        detalle_alimentaciones: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["fecha", "alimento", "cantidad", "precio", "subtotal"],
            properties: {
              fecha: { bsonType: "date" },
              alimento: { bsonType: "string" },
              cantidad: { bsonType: "int", minimum: 1 },
              precio: { bsonType: "number", minimum: 0 },
              subtotal: { bsonType: "number", minimum: 0 }
            }
          }
        },
        generado_en: { bsonType: "date" },
        sincronizado: { bsonType: "bool" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

// Indice unico: evita duplicar el reporte de un gato para el mismo periodo.
db.reportes_consumo.createIndex(
  { "gato.id_gato": 1, "periodo.inicio": 1, "periodo.fin": 1 },
  { unique: true, name: "uq_gato_periodo" }
);

// Indices de apoyo para las consultas del tablero.
db.reportes_consumo.createIndex({ estado_salud: 1 }, { name: "ix_estado_salud" });
db.reportes_consumo.createIndex({ "gato.raza": 1 }, { name: "ix_raza" });

print("Coleccion reportes_consumo creada con validador e indices.");

// =====================================================================
// 1. DATOS DE ORIGEN
// Cada registro imita la salida de Oracle. Los totales se calculan a
// partir del detalle para que el documento quede coherente.
// =====================================================================
const periodo = {
  inicio: new Date("2026-11-11T00:00:00Z"),
  fin: new Date("2026-12-11T00:00:00Z")
};

const generadoEn = new Date("2026-12-11T18:18:00Z");

const base = [
  {
    id: 1, gato: { id_gato: 1, nombre: "Nana", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "SANO",
    detalle: [
      { fecha: new Date("2026-11-21"), alimento: "Pate de Pollo", cantidad: 1, precio: 1500 },
      { fecha: new Date("2026-11-22"), alimento: "Snack de Atun", cantidad: 2, precio: 800 },
      { fecha: new Date("2026-12-10"), alimento: "Sobre de Salmon", cantidad: 1, precio: 1800 }
    ]
  },
  {
    id: 2, gato: { id_gato: 2, nombre: "Laboon", raza: "Boombay", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "EN_TRATAMIENTO",
    detalle: [
      { fecha: new Date("2026-11-25"), alimento: "Sobre de Salmon", cantidad: 1, precio: 1600 }
    ]
  },
  {
    id: 3, gato: { id_gato: 3, nombre: "Amira", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "SANO",
    detalle: [
      { fecha: new Date("2026-11-26"), alimento: "Pate de Pollo", cantidad: 1, precio: 1000 }
    ]
  },
  {
    id: 4, gato: { id_gato: 4, nombre: "Pandora", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "SANO",
    detalle: [
      { fecha: new Date("2026-11-20"), alimento: "Pate de Pollo", cantidad: 3, precio: 900 }
    ]
  },
  {
    id: 5, gato: { id_gato: 5, nombre: "Naruto", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "EN_TRATAMIENTO",
    detalle: [
      { fecha: new Date("2026-11-28"), alimento: "Sobre de Salmon", cantidad: 1, precio: 1800 }
    ]
  },
  {
    id: 6, gato: { id_gato: 6, nombre: "Huachimingo", raza: "Esfinge", sexo: "M", estado_biblioteca: "ACTIVO" },
    estado_salud: "SANO",
    detalle: [
      { fecha: new Date("2026-11-18"), alimento: "Snack de Atun", cantidad: 2, precio: 700 }
    ]
  },
  {
    id: 7, gato: { id_gato: 7, nombre: "Michi", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "CRONICO",
    detalle: [
      { fecha: new Date("2026-11-30"), alimento: "Sobre de Salmon", cantidad: 2, precio: 900 }
    ]
  },
  {
    id: 8, gato: { id_gato: 8, nombre: "Ñaña", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "SANO",
    detalle: [
      { fecha: new Date("2026-12-02"), alimento: "Pate de Pollo", cantidad: 1, precio: 1200 }
    ]
  },
  {
    id: 9, gato: { id_gato: 9, nombre: "Morocha", raza: "Azul Ruso", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "CRONICO",
    detalle: [
      { fecha: new Date("2026-11-15"), alimento: "Pate de Pollo", cantidad: 2, precio: 1700 }
    ]
  },
  {
    id: 10, gato: { id_gato: 10, nombre: "Maki", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "SANO",
    detalle: [
      { fecha: new Date("2026-12-03"), alimento: "Snack de Atun", cantidad: 1, precio: 800 }
    ]
  },
  {
    id: 11, gato: { id_gato: 11, nombre: "Negra", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    estado_salud: "SANO",
    detalle: [
      { fecha: new Date("2026-11-19"), alimento: "Snack de Atun", cantidad: 1, precio: 1100 }
    ]
  },
  {
    id: 12, gato: { id_gato: 12, nombre: "Jaspeao", raza: "Mestizo", sexo: "M", estado_biblioteca: "ACTIVO" },
    estado_salud: "SIN_DATOS",
    detalle: [
      { fecha: new Date("2026-11-29"), alimento: "Sobre de Salmon", cantidad: 2, precio: 1500 },
      { fecha: new Date("2026-12-09"), alimento: "Pate de Pollo", cantidad: 1, precio: 1000 }
    ]
  }
];

function construirDocumento(registro) {
  const detalle = registro.detalle.map((d) => ({
    fecha: d.fecha,
    alimento: d.alimento,
    cantidad: d.cantidad,
    precio: d.precio,
    subtotal: d.cantidad * d.precio
  }));

  const totalPorciones = detalle.reduce((acc, d) => acc + d.cantidad, 0);
  const totalGastado = detalle.reduce((acc, d) => acc + d.subtotal, 0);
  const numAlimentaciones = detalle.length;

  return {
    _id: registro.id,
    gato: registro.gato,
    periodo: periodo,
    consumo: {
      total_porciones: totalPorciones,
      total_gastado: totalGastado,
      num_alimentaciones: numAlimentaciones,
      promedio_por_visita: Math.round((totalGastado / numAlimentaciones) * 100) / 100
    },
    estado_salud: registro.estado_salud,
    detalle_alimentaciones: detalle,
    generado_en: generadoEn
  };
}

// =====================================================================
// 2. CREATE
// insertOne() para el primer reporte e insertMany() para el resto.
// =====================================================================
print("=== CREATE ===");

const documentos = base.map(construirDocumento);

db.reportes_consumo.insertOne(documentos[0]);
db.reportes_consumo.insertMany(documentos.slice(1));

print("Documentos insertados: " + db.reportes_consumo.countDocuments());

// =====================================================================
// 3. READ
// =====================================================================
print("=== READ 1: reportes de gatos cronicos ===");
printjson(
  db.reportes_consumo
    .find({ estado_salud: "CRONICO" }, { _id: 1, "gato.nombre": 1, estado_salud: 1, "consumo.total_gastado": 1 })
    .sort({ "consumo.total_gastado": -1 })
    .toArray()
);

print("=== READ 2: reportes por raza con notacion punto ===");
printjson(
  db.reportes_consumo
    .find({ "gato.raza": { $in: ["Mestizo", "Azul Ruso"] } }, { _id: 0, "gato.nombre": 1, "gato.raza": 1 })
    .limit(5)
    .toArray()
);

print("=== READ 3: alimentaciones con $elemMatch (Snack de Atun de 2 porciones) ===");
printjson(
  db.reportes_consumo
    .find(
      { detalle_alimentaciones: { $elemMatch: { alimento: "Snack de Atun", cantidad: { $gte: 2 } } } },
      { _id: 1, "gato.nombre": 1, estado_salud: 1 }
    )
    .toArray()
);

print("=== READ 4: periodo con $or y rango de fechas ===");
printjson(
  db.reportes_consumo
    .find(
      {
        $or: [
          { "periodo.inicio": { $gte: new Date("2026-11-01") } },
          { "periodo.fin": { $lte: new Date("2026-12-31") } }
        ],
        "consumo.total_porciones": { $gte: 2 }
      },
      { _id: 0, "gato.nombre": 1, "consumo.total_porciones": 1, "consumo.total_gastado": 1 }
    )
    .sort({ "consumo.total_gastado": -1 })
    .toArray()
);

print("=== READ 5: agregacion por raza ===");
printjson(
  db.reportes_consumo
    .aggregate([
      {
        $group: {
          _id: "$gato.raza",
          gatos: { $sum: 1 },
          total_gastado: { $sum: "$consumo.total_gastado" },
          promedio_gasto: { $avg: "$consumo.total_gastado" }
        }
      },
      { $sort: { total_gastado: -1 } },
      {
        $project: {
          _id: 0,
          raza: "$_id",
          gatos: 1,
          total_gastado: 1,
          promedio_gasto: { $round: ["$promedio_gasto", 2] }
        }
      }
    ])
    .toArray()
);

print("=== READ 6: top alimentos por subtotal (unwind del arreglo embebido) ===");
printjson(
  db.reportes_consumo
    .aggregate([
      { $unwind: "$detalle_alimentaciones" },
      {
        $group: {
          _id: "$detalle_alimentaciones.alimento",
          porciones: { $sum: "$detalle_alimentaciones.cantidad" },
          recaudado: { $sum: "$detalle_alimentaciones.subtotal" }
        }
      },
      { $sort: { recaudado: -1 } }
    ])
    .toArray()
);

// =====================================================================
// 4. UPDATE
// =====================================================================
print("=== UPDATE 1: marcar un reporte como sincronizado ===");
printjson(
  db.reportes_consumo.updateOne(
    { _id: 1 },
    { $set: { sincronizado: true } }
  )
);

print("=== UPDATE 2: corregir estado de salud y sumar una porcion ===");
printjson(
  db.reportes_consumo.updateOne(
    { _id: 2 },
    {
      $set: { estado_salud: "CRONICO" },
      $inc: { "consumo.total_porciones": 1, "consumo.total_gastado": 800 }
    }
  )
);

print("=== UPDATE 3: marcar todos los reportes como sincronizados ===");
printjson(
  db.reportes_consumo.updateMany(
    { sincronizado: { $ne: true } },
    { $set: { sincronizado: true } }
  )
);

printjson(
  db.reportes_consumo.find({}, { _id: 1, estado_salud: 1, sincronizado: 1 }).sort({ _id: 1 }).toArray()
);

// =====================================================================
// 5. DELETE
// =====================================================================
print("=== DELETE 1: eliminar un reporte puntual ===");
printjson(
  db.reportes_consumo.deleteOne({ _id: 11 })
);

print("=== DELETE 2: eliminar reportes sin datos de salud ===");
printjson(
  db.reportes_consumo.deleteMany({ estado_salud: "SIN_DATOS" })
);

print("Documentos finales: " + db.reportes_consumo.countDocuments());

// =====================================================================
// 6. VALIDACION DEL ESQUEMA
// El siguiente insert debe fallar porque estado_salud no esta permitido.
// Se captura el error para que el script continue.
// =====================================================================
print("=== VALIDACION: documento invalido rechazado ===");
try {
  db.reportes_consumo.insertOne({
    _id: 999,
    gato: { id_gato: 99, nombre: "Invalido", raza: "Mestizo", sexo: "H", estado_biblioteca: "ACTIVO" },
    periodo: periodo,
    consumo: { total_porciones: 1, total_gastado: 100, num_alimentaciones: 1, promedio_por_visita: 100 },
    estado_salud: "DESCONOCIDO",
    detalle_alimentaciones: [],
    generado_en: generadoEn
  });
  print("ERROR: el documento invalido fue aceptado.");
} catch (e) {
  print("OK: documento rechazado por el validador -> " + e.message);
}

print("=== FIN DEL SCRIPT 03 ===");
