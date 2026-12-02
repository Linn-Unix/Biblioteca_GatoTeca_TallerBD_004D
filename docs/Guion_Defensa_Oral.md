# Guion de Defensa Oral — Evaluación Final Transversal
## Biblioteca GatoTeca — Oracle PL/SQL y MongoDB Atlas

**Asignatura:** Taller de Base de Datos (BDY1103)  
**Sección:** 004D  
**Docente:** Carlos Orellana  
**Integrantes:** Aolani Caiguan, Felipe Barra, Renata Orellana, Isidora Díaz

---

## Defensa individual: rúbrica y enfoque

La presentación corresponde al 60% de la evaluación. Conviene explicar el proyecto como una solución integrada: Oracle gestiona transacciones relacionales y PL/SQL; MongoDB conserva la ficha documental del gato. La pauta asigna estos pesos a la defensa:

| Indicador | Peso | Qué demostrar |
|---|---:|---|
| IE1.4.1 | 20% | Argumentar por qué se usan procedimientos, funciones, package y triggers. |
| IE2.4.1 | 25% | Explicar cómo se integran los programas PL/SQL, generan información y pueden reutilizarse. |
| IE3.1.1 | 15% | Comparar los modelos relacional y documental y justificar su uso según el negocio. |

### Orden sugerido para explicar el proyecto

1. **Negocio:** GatoTeca combina préstamos de libros y convivencia/alimentación de gatos.
2. **Oracle:** explicar el esquema relacional en 3FN, `PKG_GATOTECA`, las validaciones, multas y triggers.
3. **Bloque PL/SQL de la pauta:** abrir `database/03_practica_et.sql` y señalar los `RECORD`, `VARRAY`, cursores explícitos parametrizados, loops anidados y pruebas de excepciones. El script consulta datos y no los modifica.
4. **MongoDB:** mostrar la colección `gatos`, el `$jsonSchema` y una operación de cada tipo CRUD.
5. **Decisión de arquitectura:** Oracle resuelve las relaciones y transacciones bibliotecarias; MongoDB representa la ficha variable del gato como documento. Ninguno reemplaza al otro.
6. **Cierre:** mencionar resultados verificados, límites actuales y mejoras futuras.

### Preguntas técnicas de Oracle que conviene practicar

**¿Qué diferencia hay entre `RECORD` y `VARRAY`?**
`RECORD` agrupa campos posiblemente de distintos tipos para representar una fila o resultado; `VARRAY` guarda una lista ordenada de tamaño máximo fijo. En la práctica, el registro contiene datos del socio/préstamo y el VARRAY mantiene las categorías de estado y sus contadores.

**¿Por qué usar dos cursores parametrizados y loops anidados?**
El cursor exterior recorre socios y entrega su identificador al cursor interior, que obtiene sus préstamos dentro de un rango de fechas. Así se genera un resumen por socio y se ve explícitamente cómo un cursor reutilizable depende de los valores del registro exterior.

**¿Cuándo se usa una excepción predefinida y cuándo una propia?**
`NO_DATA_FOUND` corresponde a una consulta `SELECT INTO` sin filas. `e_rango_fechas_invalido` expresa una regla del negocio que se define en el bloque; ambos casos tienen una prueba controlada en el script.

**¿Qué queda público o privado en `PKG_GATOTECA`?**
La especificación expone las operaciones que pueden llamar otros programas. Las validaciones y rutinas auxiliares permanecen privadas en el cuerpo para encapsular la lógica.

**¿Qué diferencia hay entre los triggers de fila y de sentencia?**
Los de fila se ejecutan por cada fila y usan `:OLD`/`:NEW`; el trigger de auditoría de multas se ejecuta una vez por instrucción DML, sin importar cuántas filas afecte.

---

## Bloque EP3: resumen ejecutivo

La EP3 implementa la **gestión de los gatos de la Biblioteca GatoTeca** en una colección documental única llamada `gatos`, dentro de la base de datos `gatoteca_db` en MongoDB Atlas.

La colección se crea con validación `$jsonSchema` estricta y cada documento combina:

* Datos simples: `_id`, nombre, raza, sexo, fechas y estado dentro de la biblioteca.
* Subdocumentos: `alimentacion_config` y `salud`.
* Arreglos: `personalidad`, `alimentos_prohibidos`, `alergias` y `patologias`.

La decisión central es modelar la ficha completa del gato como una unidad, evitando múltiples tablas y `JOIN` para la consulta diaria. El CRUD se demuestra con MongoDB Playground desde VS Code y con capturas de cada bloque.

**Mensaje principal para el docente:**

> No eliminamos el modelo relacional de la EP2; lo complementamos. Oracle sigue siendo útil para la operación bibliotecaria y contable, mientras que MongoDB es más eficiente para la ficha del gato, que se lee y actualiza como un solo documento.

---

## 6. Puntos clave de la rúbrica NoSQL

### 6.1 Explicación del problema

* GatoTeca necesita administrar la información de los gatos que viven o han vivido en la biblioteca.
* La ficha incluye identificación, fechas, estado, personalidad, alimentación, alergias y patologías.
* En un modelo relacional, esa información se reconstruye con varios `JOIN`.
* En el modelo documental, la ficha se obtiene con una sola consulta.
* Además, se requiere validar los datos para evitar registros incompletos o valores inválidos.

**Frase sugerida:**

> El problema no es solo almacenar datos, sino mantener una ficha completa, validada y fácil de consultar para cada gato.

### 6.2 Justificación de no usar `JOIN`

* La ficha del gato es una unidad de lectura y escritura.
* La alimentación, la salud y la personalidad se consultan junto con el gato; no se necesitan unir en cada operación.
* Las patologías y alergias son parte del historial del gato.
* Evitar `JOIN` reduce la complejidad de las consultas y mejora la lectura en la operación diaria.
* Si las patologías se compartieran entre muchos gatos o existiera un catálogo global, se evaluaría una referencia; para este alcance se prioriza la ficha completa.

**Frase sugerida:**

> En GatoTeca no consultamos la salud del gato por separado: la necesitamos junto con su ficha. Por eso la embebemos.

### 6.3 Defensa de subdocumentos

* `alimentacion_config` agrupa las porciones diarias máximas y los alimentos prohibidos.
* `salud` agrupa esterilización, alergias y patologías.
* Los subdocumentos conservan la información clínica y nutricional en el mismo documento.
* Se consultan con notación punto, por ejemplo `alimentacion_config.alimentos_prohibidos` y `salud.patologias.estado`.
* Evitan crear tablas auxiliares solo para agrupar campos relacionados.

**Frase sugerida:**

> Los subdocumentos no son un adorno: representan objetos del negocio que siempre se leen juntos.

### 6.4 Defensa de arreglos

* `personalidad` permite clasificar el carácter del gato y hacer campañas de adopción.
* Se consulta con `$in`, `$all` y `$nin`.
* `alimentos_prohibidos` y `alergias` representan listas variables sin tablas intermedias.
* `patologias` es un arreglo de subdocumentos con tipo, nombre, fecha y estado.
* Se consulta con notación punto, por ejemplo `salud.patologias.estado`.

**Frase sugerida:**

> Un gato puede tener varias personalidades, alergias y patologías; el arreglo modela esa multiplicidad de forma natural.

### 6.5 Explicación de las consultas CRUD

| Bloque | Operación | Qué se demuestra |
|---|---|---|
| CREATE | `insertOne()` | Inserción de una ficha completa con todos los tipos. |
| CREATE | `insertMany()` | Lote de 11 gatos variados para probar el modelo. |
| READ | `$gte` / `$lte` | Rangos sobre porciones diarias e `_id`. |
| READ | `$in` / `$all` / `$nin` | Consultas sobre el arreglo de personalidad. |
| READ | Notación punto | Acceso a `alimentacion_config.alimentos_prohibidos` y `salud.patologias.estado`. |
| READ | `$or` | Combinación de condiciones de negocio. |
| READ | Proyección + `sort()` + `limit()` | Salida limpia sin `_id` y ordenada. |
| READ | `distinct()` | Valores únicos de estado y raza. |
| UPDATE | `$set` + `$inc` | Cambio de estado y aumento de porciones diarias. |
| UPDATE | `$set` + `$push` | Dieta especial por alergia y etiqueta de seguimiento en personalidad. |
| DELETE | `deleteOne()` | Eliminación puntual por `_id`. |
| DELETE | `deleteMany()` | Depuración de gatos adoptados sin patologías. |

---

## 7. Estructura sugerida para explicar EP3

Confirma con el docente la duración asignada a la defensa final; los tiempos de la presentación de EP3 no están especificados en la pauta ET.

### 7.1 Apertura

* Saludo e identificación del equipo.
* Presentar GatoTeca: biblioteca y café de gatos.
* Señalar que la EP3 continúa el caso de las evaluaciones anteriores.
* Mencionar la base `gatoteca_db` y la colección `gatos`.
* Destacar que la colección tiene validación `$jsonSchema` estricta.

**Idea clave:** la EP3 no parte de cero; evoluciona el mismo negocio hacia un modelo documental validado.

### 7.2 Problema y alcance

* Explicar qué contiene la ficha de un gato.
* Señalar la diferencia entre la operación bibliotecaria y la gestión de los gatos.
* Delimitar el alcance: una colección, validador, CRUD, consultas y evidencias.
* Aclarar que no se migró toda la base Oracle.

### 7.3 Decisión NoSQL

* Comparar relacional vs. documental.
* Explicar por qué se eligió MongoDB para la ficha del gato.
* Justificar la ausencia de `JOIN` en la lectura diaria.
* Reconocer cuándo seguiría siendo útil Oracle.
* Mencionar que `$jsonSchema` aporta control sin perder flexibilidad.

**No decir:** “NoSQL es mejor que SQL”.  
**Decir:** “Cada modelo resuelve un problema distinto; para esta ficha, el documental es más directo”.

### 7.4 Subdocumentos y arreglos

* Mostrar el esquema `anexos/esquema_gato.json`.
* Señalar `alimentacion_config` y `salud`.
* Señalar `personalidad`, `alimentos_prohibidos`, `alergias` y `patologias`.
* Explicar la notación punto y su uso en consultas.
* Mostrar cómo el validador exige campos y enums.

### 7.5 Demostración CRUD

1. Abrir VS Code y la vista MongoDB.
2. Mostrar la conexión a `gatoteca_db`.
3. Ejecutar o mostrar la captura del script 01 (Nana, `_id: 1`).
4. Ejecutar o mostrar el script 02.
5. Recorrer las consultas de lectura.
6. Mostrar los resultados de `updateOne()` y `updateMany()`.
7. Mostrar `deleteOne()` y `deleteMany()`.
8. Cerrar con el conteo final y los documentos restantes.

**Consejo:** tener las capturas listas por si falla la conexión a internet.

### 7.6 Valor y conclusiones

* La ficha se lee completa en una consulta.
* El esquema es flexible para personalidad, alergias y patologías.
* La validación estricta protege la calidad de los datos.
* MongoDB Atlas permite escalar y administrar el clúster.
* El modelo es complementario al relacional, no un reemplazo total.
* Mejoras futuras: índices, transacciones, reportes con agregaciones y auditoría.

---

## 8. Demostración paso a paso de EP3

### Paso 1: conexión

1. Abrir VS Code.
2. Ir a la vista **MongoDB**.
3. Verificar la conexión al clúster.
4. Expandir `gatoteca_db` → `gatos`.

### Paso 2: script 01

1. Abrir `scripts/01_primer_insert.mongodb.js`.
2. Ejecutar con **Play**.
3. Mostrar la creación de la colección con validador.
4. Mostrar a Nana (`_id: 1`) y sus subdocumentos y arreglos.
5. Señalar la captura guardada en `docs/capturas/`.

### Paso 3: script 02

1. Abrir `scripts/02_gatoteca_crud_completo.mongodb.js`.
2. Explicar que vuelve a crear la colección para que el CRUD sea reproducible.
3. Ejecutar con **Play**.
4. Mostrar el resultado de cada sección.

### Paso 4: cierre

1. Mostrar `countDocuments()`.
2. Mostrar los documentos finales ordenados por `_id`.
3. Confirmar que los gatos adoptados sin patologías fueron eliminados.

---

## 9. Preguntas probables del docente sobre NoSQL

### ¿Por qué no usaron varias colecciones?

Porque la ficha del gato se lee y se escribe como una unidad. Separar alimentación, salud, personalidad y patologías obligaría a múltiples consultas o referencias para reconstruirla. Para la gestión diaria, embeber es más directo.

### ¿No se duplica la información?

Puede existir redundancia si el mismo dato se repite en varios documentos. En este alcance se acepta porque interesa conservar la ficha completa y el historial clínico de cada gato. Si las patologías se compartieran entre muchos gatos, se evaluaría una colección separada.

### ¿Cómo evitan los `JOIN`?

Usando subdocumentos y arreglos dentro del mismo documento. La alimentación, la salud, la personalidad y las patologías están embebidas. La consulta con notación punto accede a campos internos sin unir colecciones.

### ¿Qué pasa si un documento crece demasiado?

Se debe controlar el tamaño. En GatoTeca un gato tiene pocas alergias y patologías, por lo que el documento se mantiene acotado. Si creciera demasiado, se podría separar el historial clínico en otra colección.

### ¿Cómo aseguran la consistencia?

La colección usa `$jsonSchema` con `validationLevel: "strict"` y `validationAction: "error"`. MongoDB Atlas también permite transacciones en sesiones para operaciones que afectan varios documentos.

### ¿Qué pasa si insertan un documento inválido?

La validación estricta lo rechaza. Por ejemplo, un `sexo` distinto de `M` o `H`, un valor de `porciones_diarias_max` fuera de 1 a 5 o una patología sin `tipo`, `nombre`, `fecha` o `estado` provocan un error de validación.

### ¿Por qué `_id` es entero?

Porque el esquema oficial lo exige con `bsonType: "int"`. Por eso los documentos se insertan con `_id` explícito (1, 2, 3, ...) en lugar de usar el ObjectId automático.

### ¿Por qué usaron `new Date()`?

Porque MongoDB almacena fechas como tipo `Date`, lo que permite rangos, ordenamientos y comparaciones. Guardar texto obligaría a conversiones y perdería precisión.

### ¿Qué consulta demuestra el uso de arreglos?

`$in`, `$all` y `$nin` sobre `personalidad`, y la notación punto sobre `alimentos_prohibidos` y `salud.patologias.estado`.

### ¿Qué diferencia hay entre `$in` y `$all`?

`$in` busca documentos que contengan al menos uno de los valores. `$all` exige que el arreglo contenga todos los valores indicados.

### ¿Por qué el script 02 reinicia la colección?

Para aplicar el validador desde cero y que las pruebas sean reproducibles. Por eso el script 01 se ejecuta y se captura primero.

### ¿Qué mejoran del modelo?

Índices, transacciones, una colección de adopciones, auditoría de cambios y pipelines de agregación para reportes de salud y alimentación.

---

## 10. Checklist antes de exponer

- [ ] Clúster de Atlas activo y accesible.
- [ ] Extensión MongoDB for VS Code conectada.
- [ ] Base `gatoteca_db` visible.
- [ ] Script 01 ejecutado y capturado.
- [ ] Script 02 ejecutado y capturado.
- [ ] Capturas guardadas en `docs/capturas/`.
- [ ] Esquema JSON abierto para la explicación.
- [ ] Informe y guion disponibles.
- [ ] Package y triggers Oracle compilados.
- [ ] Script `database/03_practica_et.sql` ejecutado y salida revisada.
- [ ] Capturas y guion NoSQL coherentes con el resultado actual de 9 documentos finales.
- [ ] Credenciales y cadenas de conexión fuera de las capturas.
- [ ] Duración de la defensa confirmada con el docente.

---

## 11. Frases de cierre

* “La ficha del gato es la unidad natural de lectura y escritura en GatoTeca”.
* “No usamos `JOIN` porque no necesitamos reconstruir la ficha desde varias tablas: la ficha ya es un documento”.
* “Los subdocumentos representan alimentación y salud; los arreglos representan personalidad, alergias y patologías”.
* “`$jsonSchema` nos da flexibilidad documental sin perder calidad de datos”.
* “MongoDB no reemplaza a Oracle; lo complementa en la gestión documental”.
* “El resultado es una ficha más simple de consultar, validada y preparada para crecer”.
