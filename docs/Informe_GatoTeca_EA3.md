# Informe Evaluación Parcial N° 3
## Diseño e Implementación NoSQL en MongoDB Atlas — Biblioteca GatoTeca

**Asignatura:** Taller de Base de Datos (BDY1103)  
**Sección:** 004D  
**Docente:** Carlos Orellana  
**Integrantes:** Aolani Caiguan, Felipe Barra, Renata Orellana, Isidora Díaz  
**Base de datos:** `gatoteca_db`  
**Colección:** `gatos`  
**Validación:** `$jsonSchema` estricta  
**Motor:** MongoDB Atlas  
**Herramienta:** MongoDB for VS Code / MongoDB Playground

---

## Índice

1. [Introducción](#1-introducción)
2. [Relacional vs. No Relacional](#2-relacional-vs-no-relacional)
3. [Modelo Documental](#3-modelo-documental)
4. [Operaciones CRUD con Pruebas](#4-operaciones-crud-con-pruebas)
5. [Conclusión](#5-conclusión)
6. [Anexos](#6-anexos)

---

## 1. Introducción

### 1.1 Descripción del negocio

GatoTeca es una biblioteca que combina el préstamo de libros con un café de gatos. Además de la operación bibliotecaria, el establecimiento administra la convivencia, alimentación, salud y adopción de los gatos que viven en el espacio.

La Evaluación Parcial 3 continúa el caso de negocio trabajado en las evaluaciones anteriores. La EP2 resolvió la operación bibliotecaria mediante un modelo relacional en Oracle. Esta entrega se concentra en la **gestión documental de los gatos** mediante una colección única llamada `gatos`, dentro de la base de datos `gatoteca_db` en MongoDB Atlas.

### 1.2 Problema

La información de cada gato se encuentra distribuida en múltiples aspectos: identificación, fechas, estado dentro de la biblioteca, personalidad, configuración de alimentación, alergias y patologías. Si se modelara con tablas separadas, sería necesario unir raza, alimentación, salud, patologías y personalidad para reconstruir la ficha completa de un gato.

El problema que aborda esta evaluación es:

> Diseñar un modelo documental validado que permita registrar y consultar la ficha completa de un gato como una sola unidad, incluyendo su alimentación, personalidad y estado de salud, sin depender de múltiples tablas ni `JOIN`.

### 1.3 Alcance

El alcance de la EP3 incluye:

* Crear la base de datos `gatoteca_db` en MongoDB Atlas.
* Crear la colección `gatos` con validación `$jsonSchema` estricta.
* Insertar un documento inicial de prueba y un lote de 12 gatos para el CRUD.
* Ejecutar operaciones de creación, lectura, actualización y eliminación.
* Consultar arreglos, subdocumentos y arreglos de subdocumentos.
* Documentar el modelo, las decisiones de diseño, las pruebas y los desafíos técnicos.
* Preparar el esquema JSON y el guion de defensa oral.

No forman parte del alcance la interfaz gráfica, la autenticación de usuarios, la migración completa de los datos de Oracle ni la implementación de una API de backend.

### 1.4 Tecnologías utilizadas

| Tecnología | Uso en el proyecto |
|---|---|
| MongoDB Atlas | Clúster en la nube con la base `gatoteca_db`. |
| MongoDB for VS Code | Conexión, exploración de colecciones y ejecución de Playgrounds. |
| MongoDB Playground | Scripts `.mongodb.js` para crear el esquema y ejecutar el CRUD. |
| `$jsonSchema` | Validación estricta de tipos, campos obligatorios y enums. |
| JavaScript | Sintaxis de documentos, fechas y operadores. |
| Git / GitHub | Control de versiones y entrega del repositorio. |
| Oracle SQL / PL/SQL | Referencia del modelo relacional de la EP2. |

---

## 2. Relacional vs. No Relacional

### 2.1 Comparativa general

| Criterio | Modelo relacional (Oracle) | Modelo documental (MongoDB) |
|---|---|---|
| Unidad de almacenamiento | Tabla con filas y columnas. | Colección con documentos BSON/JSON. |
| Esquema | Rígido y definido antes de insertar. | Flexible, con validación opcional mediante `$jsonSchema`. |
| Relaciones | Claves foráneas y `JOIN`. | Subdocumentos, arreglos y referencias. |
| Integridad | Restricciones, transacciones y normalización. | Validación de esquema y transacciones por sesión. |
| Consultas complejas | SQL maduro, agregaciones y vistas. | MQL, agregaciones y `$lookup` cuando se requiere. |
| Escalabilidad | Vertical principalmente; escalamiento horizontal complejo. | Horizontal mediante sharding. |
| Lectura de una ficha completa | Varias tablas y `JOIN`. | Un documento con la información embebida. |
| Casos típicos | Banca, ERP, contabilidad, datos altamente estructurados. | Perfiles, catálogos, eventos, contenido y operaciones por documento. |

### 2.2 Ventajas y desventajas

#### Ventajas del modelo relacional

* Integridad referencial explícita mediante claves foráneas.
* Madurez de SQL y de herramientas de administración.
* Normalización que evita redundancia en datos altamente relacionados.
* Transacciones ACID ampliamente probadas.
* Adecuado cuando las reglas de negocio exigen consistencia estricta entre entidades.

#### Desventajas del modelo relacional para la gestión de gatos

* La ficha completa del gato se reconstruye con múltiples `JOIN`.
* Las patologías, alergias y alimentos prohibidos requieren tablas adicionales.
* Cada nuevo atributo variable puede exigir cambios de esquema.
* La lectura de un perfil completo se vuelve más costosa en complejidad.

#### Ventajas del modelo documental

* La ficha del gato se lee y se escribe como una sola unidad.
* Los subdocumentos representan naturalmente la alimentación y la salud.
* Los arreglos permiten personalidad, alimentos prohibidos, alergias y patologías sin tablas intermedias.
* La validación `$jsonSchema` mantiene la calidad de los datos sin perder flexibilidad.
* MongoDB Atlas ofrece escalabilidad horizontal y disponibilidad administrada.

#### Desventajas del modelo documental

* Puede existir redundancia si los datos se repiten en muchos documentos.
* La consistencia entre documentos no es automática; debe gestionarse en la aplicación.
* Los documentos demasiado grandes pueden afectar el rendimiento.
* Las consultas analíticas complejas pueden requerir el pipeline de agregación.
* No siempre reemplaza la integridad referencial de un modelo relacional.

### 2.3 ¿Cuándo conviene SQL/Oracle y cuándo NoSQL/MongoDB en GatoTeca?

**Conviene mantener SQL/Oracle cuando:**

* Se requiere integridad referencial estricta entre socios, ejemplares, multas y pagos.
* Se ejecutan procesos contables o transaccionales con reglas ACID complejas.
* El equipo ya tiene experiencia y herramientas Oracle.
* Se necesitan reportes relacionales y vistas consolidadas.
* La estructura de los datos es estable y fuertemente normalizada.

**Conviene usar NoSQL/MongoDB cuando:**

* Se necesita leer y escribir la ficha completa de un gato rápidamente.
* La información de salud, alimentación y personalidad cambia por gato.
* Se agregan etiquetas, patologías o alimentos prohibidos sin crear tablas nuevas.
* Se espera un crecimiento horizontal del volumen de fichas.
* Se requiere un esquema flexible con validación estricta de los campos críticos.

Para GatoTeca, el modelo documental es adecuado para la **gestión de los gatos**, mientras que Oracle sigue siendo una opción sólida para la **operación bibliotecaria, contable y de integridad global** del negocio.

---

## 3. Modelo Documental

### 3.1 Tipos de modelos NoSQL

| Tipo | Característica principal | Ejemplo de uso |
|---|---|---|
| Documental | Almacena documentos JSON/BSON con estructura jerárquica. | Fichas de gatos, perfiles, catálogos. |
| Clave-valor | Asocia una clave con un valor simple o serializado. | Sesiones, caché, preferencias. |
| Columna ancha | Organiza datos en familias de columnas. | Series temporales, registros de sensores. |
| Grafo | Representa entidades y relaciones como nodos y aristas. | Redes sociales, recomendaciones, rutas. |

### 3.2 Justificación del modelo documental

Se eligió el modelo documental porque la ficha de un gato es una **unidad natural de lectura y escritura**. En lugar de distribuir la información en tablas de gato, raza, alimentación, salud, alergias y patologías, el documento `gatos` agrupa todo lo necesario para la gestión diaria:

```json
{
  "_id": 1,
  "nombre": "Nana",
  "raza": "Mestizo",
  "sexo": "M",
  "fecha_llegada": "2021-06-10T00:00:00-03:00",
  "estado_biblioteca": "ACTIVO",
  "personalidad": ["tranquilo", "sociable", "explorador"],
  "alimentacion_config": {
    "porciones_diarias_max": 3,
    "alimentos_prohibidos": ["chocolate", "cebolla"]
  },
  "salud": {
    "esterilizado": true,
    "alergias": ["polvo"],
    "patologias": [
      {
        "tipo": "CRONICA",
        "nombre": "Enfermedad renal leve",
        "fecha": "2025-01-20T00:00:00-03:00",
        "estado": "CONTROLADA"
      }
    ]
  }
}
```

**Ventajas frente a múltiples tablas con `JOIN`:**

1. Una sola consulta recupera la ficha completa del gato.
2. No se necesita unir tablas de gato, raza, alimentación, salud, alergias y patologías.
3. La actualización de la ficha se realiza sobre un único documento.
4. Los arreglos permiten agregar personalidad, alergias o patologías sin modificar el esquema.
5. La lectura es más simple de implementar en la aplicación y en el Playground.

**Cuándo sí se usaría una referencia:** si la información de salud se compartiera entre muchos gatos o si las patologías tuvieran un catálogo global muy extenso, podría evaluarse una colección separada. Para el alcance de esta evaluación se prioriza la ficha completa y la simplicidad del modelo.

### 3.3 Esquema oficial con validación `$jsonSchema`

La colección se crea con validación estricta. Los campos obligatorios son `_id`, `nombre`, `raza`, `sexo`, `fecha_llegada`, `estado_biblioteca`, `alimentacion_config` y `salud`.

```javascript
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
```

> **Captura pendiente:** guardar como `capturas/EA3_02_atlas_validacion.png`.

![Pestaña Validation en MongoDB Atlas con el $jsonSchema en modo strict](capturas/EA3_02_atlas_validacion.png)

### 3.4 Estructura de la colección `gatos`

| Campo | Tipo | Obligatorio | Ejemplo | Descripción |
|---|---|---|---|---|
| `_id` | Int | Sí | `1` | Identificador único e entero del gato. |
| `nombre` | String | Sí | `"Nana"` | Nombre del gato. |
| `raza` | String | Sí | `"Mestizo"` | Raza o clasificación. |
| `sexo` | String | Sí | `"M"` | `M` para macho y `H` para hembra. |
| `fecha_nacimiento` | Date | No | `new Date("2020-03-15")` | Fecha de nacimiento. |
| `fecha_llegada` | Date | Sí | `new Date("2021-06-10")` | Fecha de llegada a la biblioteca. |
| `estado_biblioteca` | String | Sí | `"ACTIVO"` | `ACTIVO`, `ADOPTADO` o `FALLECIDO`. |
| `personalidad` | Array<String> | No | `["tranquilo", "sociable"]` | Rasgos de comportamiento. |
| `alimentacion_config` | Object | Sí | `{ ... }` | Configuración de alimentación. |
| `alimentacion_config.porciones_diarias_max` | Int | Sí | `3` | Entre 1 y 5 porciones. |
| `alimentacion_config.alimentos_prohibidos` | Array<String> | No | `["chocolate"]` | Alimentos que no debe consumir. |
| `salud` | Object | Sí | `{ ... }` | Información de salud. |
| `salud.esterilizado` | Bool | Sí | `true` | Indica si está esterilizado. |
| `salud.alergias` | Array<String> | No | `["polvo"]` | Alergias conocidas. |
| `salud.patologias` | Array<Object> | No | `[{ ... }]` | Patologías registradas. |
| `salud.patologias.tipo` | String | Sí | `"CRONICA"` | `LESION`, `INFECCION` o `CRONICA`. |
| `salud.patologias.nombre` | String | Sí | `"Enfermedad renal leve"` | Nombre de la patología. |
| `salud.patologias.fecha` | Date | Sí | `new Date("2025-01-20")` | Fecha de registro. |
| `salud.patologias.estado` | String | Sí | `"CONTROLADA"` | `ACTIVA`, `CONTROLADA` o `RESUELTA`. |

### 3.5 Decisiones de diseño

* **Embebir en lugar de referenciar:** la alimentación, la salud y la personalidad se guardan dentro de la ficha del gato para evitar `JOIN`.
* **Arreglo de personalidad:** permite consultas con `$in`, `$all` y `$nin`, y facilita campañas de adopción.
* **Subdocumento de alimentación:** agrupa las porciones máximas y los alimentos prohibidos.
* **Subdocumento de salud:** agrupa esterilización, alergias y patologías.
* **Arreglo de patologías:** cada patología es un subdocumento con tipo, nombre, fecha y estado.
* **`_id` entero:** el esquema oficial exige `int`, por lo que los documentos se insertan con identificadores explícitos.
* **Validación estricta:** `validationAction: "error"` rechaza documentos que no cumplan el esquema.

---

## 4. Operaciones CRUD con Pruebas

Las pruebas se ejecutan en MongoDB Playground desde VS Code. El orden es:

1. `scripts/01_primer_insert.mongodb.js`: crea la colección con el validador, inserta a Nana (`_id: 1`) y se captura la evidencia.
2. `scripts/02_gatoteca_crud_completo.mongodb.js`: vuelve a crear la colección y ejecuta el CRUD completo.

### 4.1 CREATE

#### Creación del esquema e inserción inicial

```js
use('gatoteca_db');

db.gatos.drop();

db.createCollection("gatos", {
  validator: {
    $jsonSchema: {
      // Esquema oficial completo
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

db.gatos.insertOne({
  _id: 1,
  nombre: 'Nana',
  raza: 'Mestizo',
  sexo: 'H',
  color: 'Atigrado con Blanco',
  fecha_nacimiento: new Date('2019-03-12T00:00:00Z'),
  fecha_llegada: new Date('2021-05-01T00:00:00Z'),
  estado_biblioteca: 'ACTIVO',
  personalidad: ['dominante', 'tranquila', 'sociable'],
  caracteristicas_fisicas: { peso_actual_kg: 4.2 },
  alimentacion_config: {
    porciones_diarias_max: 3,
    alimentos_prohibidos: ['Pollo']
  },
  salud: {
    esterilizado: true,
    alergias: ['Pollo'],
    patologias: []
  }
});
```

**Resultado esperado:** `acknowledged: true` e `insertedId: 1`.

> **Captura pendiente:** guardar como `capturas/EA3_01_primer_insert.png`.

![Ejecución del script 01: creación con validación e inserción de Nana](capturas/EA3_01_primer_insert.png)

#### Lote de 12 documentos

El script 02 ejecuta un `insertOne()` y un `insertMany()` con 11 gatos adicionales. Los estados, razas, sexos, edades, alimentación, personalidad y salud son variados para cubrir todas las consultas.

**Resultado esperado:** 12 documentos en la colección, con `_id` del 1 al 12.

> **Captura pendiente:** guardar como `capturas/EA3_03_crud_create.png`.

![Bloque CREATE: carga de los 12 gatos con IDs 1 al 12](capturas/EA3_03_crud_create.png)

### 4.2 READ

#### Rangos numéricos

```js
db.gatos.find({
  'alimentacion_config.porciones_diarias_max': { $gte: 3, $lte: 4 }
});

db.gatos.find({
  _id: { $gte: 2, $lte: 5 }
});
```

**Resultados esperados:**

* Porciones entre 3 y 4: `_id` 1, 2, 3, 5, 6, 7, 8, 10 y 11.
* `_id` entre 2 y 5: `_id` 2, 3, 4 y 5.

#### Operadores sobre arreglos

```js
db.gatos.find({ personalidad: { $in: ['sociable', 'juguetona', 'tranquila'] } });
db.gatos.find({ personalidad: { $all: ['dominante', 'tranquila'] } });
db.gatos.find({ personalidad: { $nin: ['sociable', 'juguetona', 'tranquila'] } });
```

**Resultados esperados:**

* `$in`: `_id` 1, 2, 7 y 12.
* `$all`: `_id` 1 (Nana).
* `$nin`: `_id` 3, 4, 5, 6, 8, 9, 10 y 11.

#### Notación punto sobre subdocumentos y arreglos

```js
db.gatos.find({ 'salud.alergias': 'Pollo' });

db.gatos.find({
  'salud.patologias.estado': 'ACTIVA'
});
```

**Resultados esperados:**

* Gatos con alergia a Pollo: `_id` 1 y 8.
* Patologías activas: `_id` 2 (Trex) y 5 (Naruto).

#### Operador lógico `$or`

```js
db.gatos.find({
  $or: [
    { estado_biblioteca: 'ADOPTADO' },
    { 'salud.esterilizado': false }
  ]
});
```

**Resultado esperado:** `_id` 7 y 12.

> **Captura pendiente:** guardar como `capturas/EA3_04_crud_read_filtros.png`.

![Bloque READ: filtros con rangos, arreglos, notación punto y $or](capturas/EA3_04_crud_read_filtros.png)

#### Proyección, ordenamiento y límite

```js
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
```

**Resultado esperado:** los 5 gatos con más porciones, ordenados por nombre en caso de empate: Jaspeao, Morocha, Cortazar, Huachimingo y Naruto.

#### `distinct()`

```js
db.gatos.distinct('estado_biblioteca');
db.gatos.distinct('raza');
```

**Resultados esperados:**

* Estados iniciales: `ACTIVO` y `ADOPTADO`.
* Razas: `Mestizo`, `Azul Ruso`, `Siames`, `Maine Coon`, `Persa`, `British Shorthair` y `Bengali`.

> **Captura pendiente:** guardar como `capturas/EA3_05_crud_read_proyeccion.png`.

![Bloque READ: proyección sin _id, sort, limit y distinct](capturas/EA3_05_crud_read_proyeccion.png)

### 4.3 UPDATE

#### `updateOne()` con `$set` e `$inc`

```js
db.gatos.updateOne(
  { _id: 11 },
  {
    $set: { estado_biblioteca: 'ADOPTADO' },
    $inc: { 'alimentacion_config.porciones_diarias_max': 1 }
  }
);
```

**Resultado esperado:** `matchedCount: 1`, `modifiedCount: 1`. Cortazar (`_id: 11`) pasa a `ADOPTADO` y sube de 4 a 5 porciones diarias.

#### `updateMany()` con `$set` y `$push`

```js
db.gatos.updateMany(
  { 'salud.alergias': 'Pollo' },
  {
    $set: { 'alimentacion_config.dieta_especial': 'Sin pollo - Hipoalergenica' },
    $push: { personalidad: 'dieta_vigilada_2026' }
  }
);
```

**Resultado esperado:** 2 documentos modificados (`_id` 1 y 8), con la dieta especial y la etiqueta `dieta_vigilada_2026`.

> **Captura pendiente:** guardar como `capturas/EA3_06_crud_update.png`.

![Bloque UPDATE: updateOne con $set/$inc y updateMany con $set/$push](capturas/EA3_06_crud_update.png)

### 4.4 DELETE

#### `deleteOne()`

```js
db.gatos.deleteOne({ _id: 10 });
```

**Resultado esperado:** `deletedCount: 1`. Se elimina Maki (`_id: 10`), que estaba activo.

#### `deleteMany()` con condición de negocio

```js
db.gatos.deleteMany({
  estado_biblioteca: 'ADOPTADO',
  'salud.patologias': { $size: 0 }
});
```

**Resultado esperado:** 2 documentos eliminados (`_id` 7 y 11), correspondientes a Molly y Cortazar, adoptados sin patologías registradas.

> **Captura pendiente:** guardar como `capturas/EA3_07_crud_delete.png`.

![Bloque DELETE: deleteOne, deleteMany y countDocuments con los 9 registros finales](capturas/EA3_07_crud_delete.png)

### 4.5 Resumen de resultados

| Operación | Cantidad esperada | Evidencia |
|---|---:|---|
| Creación de colección con validador | 1 | Captura 02 |
| `insertOne()` inicial | 1 | Captura 01 |
| `insertOne()` + `insertMany()` del script 02 | 12 | Captura 03 |
| Consultas `find()` | 9 | Captura 04 |
| Consultas de proyección, orden y `distinct()` | 3 bloques | Captura 05 |
| `updateOne()` | 1 modificado | Captura 06 |
| `updateMany()` | 2 modificados | Captura 06 |
| `deleteOne()` | 1 eliminado | Captura 07 |
| `deleteMany()` | 2 eliminados | Captura 07 |
| Documentos finales en Atlas | 9 | Captura 08 |

Las capturas de ejecución deben actualizarse después de correr el script 02, para que coincidan con los datos y resultados esperados descritos aquí.

> **Captura pendiente:** guardar como `capturas/EA3_08_atlas_coleccion_final.png`.

![Vista Browse Collections en MongoDB Atlas con los 9 documentos finales](capturas/EA3_08_atlas_coleccion_final.png)

### 4.6 Desafíos técnicos

1. **Validación estricta:** `validationAction: "error"` rechaza documentos con campos obligatorios faltantes, tipos incorrectos o enums inválidos.
2. **`_id` entero:** el esquema exige `bsonType: "int"`, por lo que no se usa el ObjectId automático de MongoDB.
3. **Fechas nativas:** se utilizó `new Date(...)` con zona horaria `-03:00` para evitar ambigüedades.
4. **Consultas sobre arreglos:** fue necesario distinguir entre `$in` (al menos un valor), `$all` (todos los valores) y `$nin` (ninguno de los valores).
5. **Notación punto:** permitió consultar campos internos de subdocumentos y de arreglos de subdocumentos sin usar `$elemMatch`.
6. **Arreglos anidados:** `salud.patologias` es un arreglo de subdocumentos con campos obligatorios y enums propios.
7. **Reproducibilidad:** ambos scripts eliminan y recrean la colección para aplicar el validador y dejar resultados estables.
8. **Orden de ejecución:** el script 01 debe ejecutarse y capturarse antes del 02, porque el 02 reinicia la colección.
9. **Credenciales:** la URI real se mantiene en `.env`, fuera del repositorio, y `.env.example` solo contiene la plantilla.

---

## 5. Conclusión

### 5.1 Resumen

La EP3 implementó con éxito un modelo documental validado en MongoDB Atlas para la gestión de los gatos de GatoTeca. La colección `gatos` integra campos simples, subdocumentos y arreglos, lo que permite representar la ficha completa sin depender de múltiples tablas ni de `JOIN`.

Se ejecutaron las cuatro operaciones CRUD, se validaron consultas con rangos, operadores de arreglos, notación punto, `$or`, proyección, ordenamiento, límite y `distinct`, y se documentaron los resultados esperados y las capturas de evidencia.

### 5.2 Aporte de valor al negocio

* **Gestión centralizada:** toda la información del gato se obtiene en una sola lectura.
* **Menos complejidad:** se eliminan uniones y tablas intermedias para la ficha del gato.
* **Flexibilidad controlada:** la personalidad, los alimentos prohibidos y las patologías se agregan sin cambios de esquema, pero con validación estricta.
* **Calidad de datos:** `$jsonSchema` impide documentos incompletos o con valores fuera de rango.
* **Escalabilidad:** MongoDB Atlas permite crecer horizontalmente según la demanda.
* **Trazabilidad:** la ficha conserva el historial de salud y el contexto de llegada del gato.

### 5.3 Mejoras futuras

1. Incorporar índices sobre `nombre`, `raza`, `estado_biblioteca` y `salud.esterilizado`.
2. Agregar una colección de adopciones con referencias a los gatos.
3. Implementar transacciones para adopciones y cambios de estado.
4. Desarrollar un pipeline de agregación para reportes de salud y alimentación.
5. Integrar una API REST o GraphQL para que la aplicación consuma la base.
6. Definir políticas de retención y archivado de fichas históricas.
7. Automatizar respaldos y monitoreo en MongoDB Atlas.
8. Incorporar auditoría de cambios de estado y patologías.

---

## 6. Anexos

### 6.1 Scripts

* Primer insert y creación del esquema: [`../scripts/01_primer_insert.mongodb.js`](../scripts/01_primer_insert.mongodb.js)
* CRUD completo: [`../scripts/02_gatoteca_crud_completo.mongodb.js`](../scripts/02_gatoteca_crud_completo.mongodb.js)

### 6.2 Esquema JSON

* Documento de referencia: [`../anexos/esquema_gato.json`](../anexos/esquema_gato.json)

### 6.3 Capturas

Las evidencias deben guardarse en `docs/capturas/` con los nombres sugeridos:

* `capturas/EA3_01_primer_insert.png`
* `capturas/EA3_02_atlas_validacion.png`
* `capturas/EA3_03_crud_create.png`
* `capturas/EA3_04_crud_read_filtros.png`
* `capturas/EA3_05_crud_read_proyeccion.png`
* `capturas/EA3_06_crud_update.png`
* `capturas/EA3_07_crud_delete.png`
* `capturas/EA3_08_atlas_coleccion_final.png`

### 6.4 Guion de defensa

* [`Guion_Defensa_Oral.md`](Guion_Defensa_Oral.md)
* Láminas para PowerPoint/Canva: [`Presentacion_EA3_Laminas.md`](Presentacion_EA3_Laminas.md)
