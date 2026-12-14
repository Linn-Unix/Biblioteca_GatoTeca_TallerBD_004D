# Presentación EA3 — Biblioteca GatoTeca
## Contenido listo para PowerPoint / Canva

**Uso:** copiar cada bloque en una lámina. Mantener poco texto, usar los bloques de código como apoyo visual y dejar las capturas de `docs/capturas/` para la defensa.

**Nota:** estas láminas corresponden a la EP3; confirmar con el docente la duración de la defensa final.

---

## Lámina 1 — Portada

### Texto en pantalla

# Biblioteca GatoTeca
## Diseño e Implementación NoSQL en MongoDB Atlas

**BDY1103 — Taller de Base de Datos**  
Sección 004D  
Docente: Carlos Orellana

**Integrantes:**  
Aolani Caiguan · Felipe Barra · Renata Orellana · Isidora Díaz

### Visual sugerido

* Fondo oscuro con acento verde MongoDB.
* Icono de gato + icono de base de datos en la nube.
* Título grande, subtítulo en una línea y datos del curso en la parte inferior.

### Notas del expositor

> “Presentamos la EP3 de GatoTeca: el diseño y la implementación de la colección documental `gatos` en MongoDB Atlas, con validación estricta y CRUD completo.”

---

## Lámina 2 — El Problema y los Datos del Negocio

### Texto en pantalla

# El problema

**GatoTeca necesita una ficha completa de cada gato para la atención diaria.**

* Identificación: `_id`, nombre, raza, sexo.
* Fechas: nacimiento y llegada.
* Estado: `ACTIVO`, `ADOPTADO`, `FALLECIDO`.
* Personalidad y convivencia.
* Alimentación: porciones y alimentos prohibidos.
* Salud: esterilización, alergias y patologías.

**Reto:** consultar y validar toda la ficha sin reconstruirla desde varias tablas.

### Visual sugerido

* Cinco tarjetas horizontales: Identidad · Fechas · Estado · Alimentación · Salud.
* Cada tarjeta con un icono y 2 palabras clave.
* Flecha central hacia una caja: “Ficha completa del gato”.

### Notas del expositor

> “No consultamos un dato aislado: en la operación diaria necesitamos la ficha completa. Si usamos tablas separadas, esa lectura se vuelve una cadena de JOIN.”

---

## Lámina 3 — SQL (Oracle) vs. NoSQL (MongoDB)

### Texto en pantalla

# SQL vs. NoSQL

| Aspecto | Oracle SQL | MongoDB |
|---|---|---|
| Estructura | Tablas y filas | Documentos JSON/BSON |
| Relaciones | Claves foráneas + `JOIN` | Subdocumentos y arreglos |
| Ficha completa | Varias tablas | Un documento |
| Esquema | Rígido | Flexible + `$jsonSchema` |
| Lectura diaria | Más uniones | Una consulta |
| Escalabilidad | Principalmente vertical | Horizontal |

### ¿Por qué evitamos múltiples `JOIN`?

```text
Oracle:  GATO ── ALIMENTACION
              ├── SALUD ── PATOLOGIA
              └── ... 4 tablas / JOIN

MongoDB: { gato + alimentacion + salud + patologias } → 1 lectura
```

### Código para la lámina

```sql
SELECT g.nombre, a.porciones_diarias_max, s.esterilizado, p.nombre
FROM gato g
JOIN alimentacion a ON a.id_gato = g.id_gato
JOIN salud s ON s.id_gato = g.id_gato
LEFT JOIN patologia p ON p.id_salud = s.id_salud
WHERE g.id_gato = 1;
```

```js
db.gatos.find({ _id: 1 });
```

### Notas del expositor

> “En Oracle la ficha se arma con varias tablas. En MongoDB la ficha ya está embebida. No decimos que SQL sea peor: cada modelo resuelve un problema distinto. Para la lectura diaria del gato, el documento es más directo.”

---

## Lámina 4 — Modelo Documental `gatos` + `$jsonSchema`

### Texto en pantalla

# Un documento = una ficha completa

**Campos simples:** `_id`, `nombre`, `raza`, `sexo`, `fecha_llegada`, `estado_biblioteca`.

**Subdocumentos:** `alimentacion_config`, `salud`.

**Arreglos:** `personalidad`, `alimentos_prohibidos`, `alergias`, `patologias`.

**Reglas `strict`:**
* `_id` entero.
* `sexo`: `M` o `H`.
* `estado_biblioteca`: `ACTIVO`, `ADOPTADO`, `FALLECIDO`.
* `porciones_diarias_max`: 1 a 5.
* Patologías con `tipo`, `nombre`, `fecha` y `estado`.

### JSON de Nana para proyectar

```json
{
  "_id": 1,
  "nombre": "Nana",
  "raza": "Mestizo",
  "sexo": "M",
  "fecha_nacimiento": "2020-03-15T00:00:00-03:00",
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

### Validación para destacar

```js
validationLevel: "strict",
validationAction: "error"
```

### Visual sugerido

* Proyectar el JSON en un bloque grande.
* Resaltar con colores: campos simples en blanco, subdocumentos en verde, arreglos en amarillo y reglas `strict` en rojo.
* Al costado, tres etiquetas: **Simple · Subdocumento · Arreglo**.

### Notas del expositor

> “Este es Nana. Toda su información está en un documento. La alimentación y la salud son subdocumentos; la personalidad, los alimentos prohibidos y las patologías son arreglos. El validador impide guardar un gato incompleto o con un estado inválido.”

---

## Lámina 5 — Demostración CRUD en Playground

### Texto en pantalla

# CRUD en MongoDB Playground

**CREATE:** 1 `insertOne` + 11 `insertMany` = **12 gatos**.

**READ:** filtros, arreglos, notación punto y proyección.

**UPDATE:** estado, porciones y etiqueta de campaña.

**DELETE:** 1 puntual + 2 adoptados sin patologías = **9 finales**.

```text
12 documentos → deleteOne(_id 10) → 11
              → deleteMany(adoptados sin patologías) → 9
```

### Código para la lámina

```js
// READ: rangos + arreglos
db.gatos.find({
  'alimentacion_config.porciones_diarias_max': { $gte: 3, $lte: 4 },
  personalidad: { $in: ['sociable', 'juguetona', 'tranquila'] }
});
```

```js
// UPDATE: estado + incremento
db.gatos.updateOne(
  { _id: 11 },
  {
    $set: { estado_biblioteca: 'ADOPTADO' },
    $inc: { 'alimentacion_config.porciones_diarias_max': 1 }
  }
);
```

```js
// DELETE: puntual + masivo
db.gatos.deleteOne({ _id: 10 });

db.gatos.deleteMany({
  estado_biblioteca: 'ADOPTADO',
  'salud.patologias': { $size: 0 }
});

db.gatos.countDocuments({}); // 9
```

### Visual sugerido

* Dividir la lámina en cuatro columnas: CREATE · READ · UPDATE · DELETE.
* Usar capturas: `EA3_03_crud_create.png`, `EA3_04_crud_read_filtros.png`, `EA3_06_crud_update.png`, `EA3_07_crud_delete.png`.
* Cerrar con el flujo `12 → 9` en grande.

### Notas del expositor

> “Primero cargamos 12 gatos. Luego consultamos por rangos, arreglos y campos internos. Actualizamos el estado y las porciones, y finalmente eliminamos un gato puntual y dos adoptados sin patologías. Quedan 9 registros.”

---

## Lámina 6 — Conclusiones y Mejoras Futuras

### Texto en pantalla

# Conclusiones

* Una lectura recupera la ficha completa.
* Menos `JOIN` para la operación diaria.
* `$jsonSchema` asegura datos completos y válidos.
* Esquema flexible para salud, personalidad y alimentación.
* CRUD demostrado: **12 → 9 documentos**.

**Valor para GatoTeca:** atención más rápida, información confiable y base preparada para crecer.

### Índices recomendados

```js
db.gatos.createIndex({ nombre: 1 });
db.gatos.createIndex({ raza: 1 });
db.gatos.createIndex({ estado_biblioteca: 1 });
db.gatos.createIndex({ 'salud.esterilizado': 1 });
db.gatos.createIndex({ 'salud.patologias.estado': 1 });
```

### Mejoras futuras

* Colección de adopciones con referencias.
* Transacciones para cambios de estado.
* Reportes con pipeline de agregación.
* Auditoría de patologías y adopciones.
* API REST o GraphQL.
* Respaldos y monitoreo en Atlas.

### Visual sugerido

* Mitad superior: 4 conclusiones con iconos.
* Mitad inferior: bloque de índices y 4 mejoras en tarjetas.
* Cierre con la frase: **“MongoDB complementa a Oracle en la gestión documental.”**

### Notas del expositor

> “El modelo cumple el objetivo: la ficha del gato se lee completa, se valida y se actualiza sin JOIN. Como mejoras, agregaría índices, una colección de adopciones, transacciones y reportes con agregaciones.”

---

## Checklist de rúbrica

| Punto de la rúbrica | Lámina |
|---|---|
| Portada y datos del proyecto | 1 |
| Problema y datos del negocio | 2 |
| SQL/Oracle vs. NoSQL/MongoDB y justificación sin `JOIN` | 3 |
| Modelo documental y `$jsonSchema` | 4 |
| Subdocumentos, arreglos y reglas `strict` | 4 |
| Demostración CRUD y flujo 12 → 9 | 5 |
| Conclusiones, valor operativo e índices | 6 |

## Consejos de presentación

* No leer las láminas: usarlas como apoyo.
* Explicar primero el problema y luego la solución.
* Mostrar el JSON de Nana como evidencia del modelo.
* Tener las capturas listas por si falla la conexión a Atlas.
* Cerrar con la diferencia entre complementar y reemplazar a Oracle.
