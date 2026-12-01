# MiniAula

Plataforma web de cursos cortos (mini LMS): instructores crean cursos con lecciones y cuestionarios; estudiantes
se inscriben y avanzan lección por lección.

Proyecto final de **Ingeniería Web II** (2026-2), en pareja.

| Integrante | GitHub |
|---|---|
| Diego Eduardo Arcani Jurado | [@Dip1224](https://github.com/Dip1224) |
| Luis Carlos Ribera Vaca | [@LuisRibera](https://github.com/LuisRibera) |

## Stack

| Parte | Tecnología |
|---|---|
| API | Node.js · Express 5 (JavaScript con módulos ES) · Zod · pino |
| Base de datos | PostgreSQL 17 · Sequelize 6 con migraciones y seeders |
| Frontend | React · Vite · React Router · Tailwind CSS · axios |
| Despliegue | Docker Compose (API, frontend y base de datos) |

## Estructura

```
miniaula/
├── docker-compose.yml   # API, web y base de datos
├── .env.example         # variables de entorno de ejemplo
├── api/                 # backend (API REST con prefijo /api)
└── web/                 # frontend (React + Vite, servido con Nginx)
```

## Cómo levantar

**Requisito:** solo [Docker](https://docs.docker.com/get-docker/) con Docker Compose (Docker Desktop en Windows y
macOS). No hace falta instalar Node.js ni PostgreSQL.

```bash
git clone https://github.com/Dip1224/miniaula.git
cd miniaula
docker compose up --build
```

La primera vez tarda unos minutos (descarga imágenes e instala dependencias). Cuando termina:

| Servicio | Dirección |
|---|---|
| Web | http://localhost:8080 (la página de inicio muestra "API OK") |
| API | http://localhost:3000/api/health → `{"status":"ok"}` |
| Base de datos | `127.0.0.1:15432` (solo desde tu máquina) |

No hace falta crear un `.env`: `docker-compose.yml` trae valores por defecto para todo. Al arrancar, la API aplica las
migraciones y carga los usuarios de prueba si la base está vacía.

```bash
docker compose down       # detiene todo; los datos se conservan
docker compose up         # vuelve a levantar sin reconstruir
docker compose down -v    # detiene todo y BORRA los datos (al volver a levantar se cargan de nuevo los de prueba)
```

> En el log de la API aparece `.env not found. Continuing without it.`: es un aviso, no un error. En Docker las
> variables llegan desde `docker-compose.yml`.

### Si un puerto está ocupado

Crea un archivo `.env` en la raíz (puedes copiar `.env.example`) y cambia solo el puerto que choca, por ejemplo:

```bash
API_PORT=3100
WEB_PORT=8180
```

Lo mismo vale para la base con `DB_HOST_PORT` (por ejemplo `DB_HOST_PORT=25432`; si además corres la API o los tests
sin Docker, cambia el mismo puerto en `api/.env`). En Windows, un error como
"bind: An attempt was made to access a socket in a way forbidden by its access permissions" significa que el
sistema reservó ese puerto: elige otro.

Después vuelve a construir con `docker compose up --build`. La web se compila apuntando al puerto nuevo de la API y
CORS acepta el puerto nuevo de la web; no hay que cambiar nada más.

## Variables de entorno

Las de la raíz las lee `docker-compose.yml`. Todas tienen un valor por defecto, así que el `.env` es opcional.

| Variable | Por defecto | Para qué |
|---|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `miniaula` / `miniaula` / `miniaula` | Usuario, contraseña y nombre de la base |
| `DB_HOST_PORT` | `15432` | Puerto de la base en tu máquina (no se usa 5432 para no chocar con otro Postgres, ni uno alto que Windows pueda reservar) |
| `API_PORT` | `3000` | Puerto de la API en tu máquina |
| `WEB_PORT` | `8080` | Puerto de la web en tu máquina |
| `JWT_SECRET` | un valor de desarrollo | Firma de los tokens. **En un despliegue real se cambia** por uno propio de al menos 32 caracteres |
| `JWT_EXPIRES_IN` | `1d` | Duración de la sesión |
| `LOG_LEVEL` | `info` | Detalle de los logs de la API |
| `CORS_ORIGIN` | la web en `WEB_PORT` y Vite en `5173` | Orígenes que pueden llamar a la API |
| `VITE_API_URL` | `http://localhost:${API_PORT}/api` | URL de la API **vista desde el navegador**; se fija al compilar la web |

Para trabajar sin Docker hay dos archivos más: `api/.env.example` (con `DATABASE_URL` y `DATABASE_URL_TEST`) y
`web/.env.example` (con `VITE_API_URL`). El `.env` real nunca se sube al repositorio.

## Desarrollo sin Docker (API y web)

Requiere Node.js 24 o más nuevo. La base sigue corriendo en Docker:

```bash
docker compose up -d db

cd api
npm ci
cp .env.example .env      # cambia JWT_SECRET por uno propio
npm run db:migrate
npm run db:seed
npm run dev               # http://localhost:3000/api/health

cd ../web
npm ci
cp .env.example .env
npm run dev               # http://localhost:5173
```

## Tests

Los tests de la API usan su **propia base**, `miniaula_test`, que se crea sola la primera vez. Nunca tocan la base de
desarrollo: si `DATABASE_URL_TEST` falta, no termina en `_test`, no es local o apunta a la misma base que
`DATABASE_URL`, los tests no arrancan.

```bash
docker compose up -d db
cd api
cp .env.example .env      # si todavía no lo tienes
npm test
npm run lint
```

En la web, dentro de `web/`: `npm test` (no necesita la base), `npm run lint` y `npm run build`.

## Usuarios de prueba

Se cargan solos la primera vez que arranca la API (o con `npm run db:seed`). Todos usan la contraseña
`MiniAula2026!`, guardada con bcrypt:

| Rol | Email | Qué tiene |
|---|---|---|
| Instructor | `instructor@miniaula.test` | 2 cursos publicados y "Git en equipo" en borrador (sin inscritos, para reordenar) |
| Instructor | `instructor2@miniaula.test` | 1 curso publicado y 1 archivado |
| Estudiante | `estudiante@miniaula.test` | Sin inscripciones: para recorrer la inscripción desde cero |
| Estudiante | `estudiante2@miniaula.test` | Avance a medias y un cuestionario reprobado en "JavaScript desde cero" |
| Estudiante | `estudiante3@miniaula.test` | "Inglés para reuniones de trabajo" terminado y avance en otro curso |

Los cursos publicados tienen 5 lecciones y dos cuestionarios cada uno. El seed no duplica nada: los usuarios solo se
crean si no existen y los cursos solo si la base no tiene ninguno.

## Documentación de la API

Todas las rutas usan el prefijo `/api`. Los errores siempre tienen la forma
`{ "error": { "code", "message", "details" } }`.

- **Swagger UI:** http://localhost:3000/api/docs (se puede probar cada endpoint con "Try it out"; para los que piden
  sesión, el botón "Authorize" recibe el token).
- **Especificación OpenAPI en JSON:** http://localhost:3000/api/openapi.json (se puede importar en Postman).

Cada endpoint nuevo se documenta en el mismo cambio que lo agrega.

## Arquitectura

### API (`api/src/`)

Un módulo por dominio en `modules/` (`auth`, `usuarios`, `catalogo`, `cursos`, `lecciones`, `preguntas`,
`inscripciones`, `progreso`, `panel` y `salud`), cada uno con las mismas capas:

```
petición → routes → middlewares → controller → service → repository → modelos de Sequelize → PostgreSQL
```

| Capa | Qué hace |
|---|---|
| `*.routes.js` | Declara la ruta y encadena los middlewares que le tocan |
| `*.schemas.js` | Esquemas Zod de `body`, `params` y `query`; el middleware `validar` los aplica antes del controlador |
| `*.controller.js` | Lee la petición ya validada, llama al servicio y responde. Sin reglas de negocio ni consultas |
| `*.service.js` | Reglas de negocio (RN-01 a RN-08), transacciones y errores con código propio |
| `*.repository.js` | Las únicas consultas a la base, con los modelos de `models/` |
| `*.docs.js` | La parte de la especificación OpenAPI de ese módulo, con ejemplos |

Middlewares compartidos (`middlewares/`):

| Middleware | Para qué |
|---|---|
| `autenticar` | Verifica el JWT (`Authorization: Bearer …`) y deja el usuario en la petición |
| `requerirRol` | Deja pasar solo al rol indicado (`instructor` o `estudiante`) |
| `duenio` | Carga el curso, la lección o la pregunta y comprueba que sea del instructor del token (RN-07) |
| `inscripcion` | Comprueba que el estudiante esté inscrito en el curso de la lección antes de mostrarla (RT-B03) |
| `validar` | Aplica el esquema Zod; si falla responde 400 `VALIDACION` con el detalle de cada campo |
| `limiteLogin` | Rate limit del login: 10 intentos fallidos por IP cada 15 minutos |
| `noEncontrado` y `errores` | 404 para rutas que no existen y manejador central que da siempre `{ "error": { "code", "message", "details" } }` |

En `app.js` van, en este orden: logs de cada petición con pino (sin el header `Authorization`), helmet, CORS con el
origen de la web, JSON, el límite del login, las rutas y, al final, los dos manejadores de error.

### Web (`web/src/`)

| Carpeta | Qué hay |
|---|---|
| `pages/` | Una pantalla por ruta (14) |
| `components/` | Piezas reutilizables: navbar, formularios, `EstadoRemoto` (carga, error y vacío), paginación |
| `routes/` | Rutas protegidas por sesión y por rol, y las reglas de navegación |
| `context/` | `AuthContext`: usuario y token, guardados en `localStorage` |
| `hooks/` | `useAuth`, `useFetch` (carga con reintento que descarta respuestas viejas), `useInscripcionEnCurso` |
| `services/` | Un archivo por recurso de la API sobre una instancia de axios; los interceptores agregan el token y cierran la sesión ante un 401 |
| `formularios/` | Esquemas Zod de los formularios (mensajes en español) y el paso de los errores de la API a cada campo |

Las reglas de negocio se validan siempre en la API; las de la web son solo ayuda para el usuario.

## Decisión técnica: calificar en el servidor con el curso bloqueado

El reto central es el avance secuencial: una lección se desbloquea solo si las anteriores están superadas, y un
cuestionario permite como máximo 3 intentos (RN-01 a RN-03). Si el estudiante manda dos intentos a la vez (doble clic,
dos pestañas), las dos peticiones podrían leer "le queda 1 intento" y guardar las dos.

Cómo lo resolvimos:

1. **La respuesta correcta nunca sale del servidor.** `indiceCorrecto` no aparece en ninguna respuesta, ni siquiera
   para el instructor (D1). El estudiante envía los índices elegidos y la nota la calcula la API
   (`api/src/utils/calificar.js`).
2. **Todo pasa en una transacción con el curso bloqueado.** Completar una lección o rendir un cuestionario abre una
   transacción y bloquea la fila del curso con `SELECT … FOR UPDATE` (`bloquearCurso` en
   `api/src/modules/cursos/cursos.repository.js`). Dentro, y en este orden: se vuelve a comprobar que la lección esté
   desbloqueada, que sea un cuestionario con preguntas y que queden intentos; después se califica y se guardan el
   intento, la mejor nota y el porcentaje del curso. Una segunda petición espera a que termine la primera y ve el
   progreso ya actualizado.
3. **La base lo garantiza también.** `progresos` tiene `CHECK (intentos BETWEEN 0 AND 3)` y una fila única por
   inscripción y lección, así que un error en el código tampoco podría guardar un cuarto intento.

El test `dos intentos a la vez cuando queda uno: un 201 y un 422, y quedan 3 intentos`
(`api/tests/intentos.test.js`) lanza las dos peticiones a la vez contra PostgreSQL real y comprueba el resultado.

Por qué no calificar en el navegador: habría que mandarle las respuestas correctas junto con la lección, y
cualquiera las vería en las herramientas del navegador (RN-02).

## Modelo de datos

Las seis entidades del enunciado, con los mismos campos (en la base, en `snake_case`):

| Tabla | Campos | Relaciones |
|---|---|---|
| `usuarios` | `id`, `nombre`, `email`, `password_hash`, `rol`, `creado_en` | Un instructor tiene muchos cursos; un estudiante, muchas inscripciones |
| `cursos` | `id`, `titulo`, `descripcion`, `categoria`, `nivel`, `estado`, `instructor_id`, `creado_en` | Tiene muchas lecciones e inscripciones |
| `lecciones` | `id`, `titulo`, `tipo`, `contenido`, `video_url`, `orden`, `nota_minima`, `curso_id` | Un cuestionario tiene muchas preguntas |
| `preguntas` | `id`, `enunciado`, `opciones` (JSONB), `indice_correcto`, `leccion_id` | Pertenece a una lección |
| `inscripciones` | `id`, `estudiante_id`, `curso_id`, `fecha_inscripcion`, `completado` | Única por estudiante y curso |
| `progresos` | `id`, `inscripcion_id`, `leccion_id`, `completada`, `intentos`, `mejor_nota`, `actualizado_en` | Único por inscripción y lección |

No agregamos tablas ni columnas. Sí agregamos restricciones en la base para que las reglas valgan aunque falle el
código (`api/src/db/migrations/`):

- **Valores válidos:** `rol`, `categoria`, `nivel`, `estado` y `tipo` solo aceptan los de sus listas; el email se
  guarda en minúsculas y es único.
- **Lecciones:** `orden` desde 1 y único por curso. La unicidad es *diferible* para poder reordenar todas las
  lecciones en una sola transacción. `nota_minima` va de 0 a 100, solo existe en los cuestionarios y es obligatoria
  en ellos.
- **Preguntas:** entre 2 y 6 opciones, y `indice_correcto` dentro de ese rango.
- **Progreso:** `intentos` de 0 a 3 y `mejor_nota` de 0 a 100.
- **Borrados:** borrar un curso borra sus lecciones y preguntas, pero un curso con inscritos no se puede borrar
  (RN-06: se archiva). Tampoco se borra un usuario con cursos o inscripciones.
- **Índices** en las claves foráneas que se consultan seguido (`instructor_id`, `curso_id`, `leccion_id`) y en
  `cursos.estado` para el catálogo.

## Seguridad y dependencias

- Contraseñas con bcrypt (hasta 72 bytes, el límite de bcrypt); JWT con expiración; rate limit en el login; helmet;
  CORS solo con el origen de la web; los logs no guardan el header `Authorization`.
- Ninguna respuesta incluye `passwordHash` ni `indiceCorrecto`: hay tests de la API y de la documentación que lo
  comprueban.

Resultado de `npm audit --omit=dev` (solo dependencias de producción), medido el 2026-11-26:

| Parte | Resultado |
|---|---|
| `web/` | 0 vulnerabilidades |
| `api/` | 7 moderadas, ninguna alta ni crítica, todas en dos cadenas sin arreglo compatible |

Las 7 moderadas de la API:

- **`sequelize-cli` → `js-beautify` → `editorconfig`, `glob`, `minimatch`.** `sequelize-cli` solo corre las
  migraciones y el seed al arrancar; no atiende peticiones. npm propone pasar a una versión vieja que rompe los
  comandos.
- **`sequelize` → `uuid`.** El fallo está en `uuid` v3/v5/v6 cuando se le pasa un buffer, y la API no genera UUID
  (los ids son enteros). El único "arreglo" que ofrece npm es bajar a `sequelize` 3, varios años más viejo.

Se revisan de nuevo antes de cada entrega.

## Integración continua

Cada pull request y cada push a `main` corren en GitHub Actions:

| Workflow | Job | Qué comprueba |
|---|---|---|
| `pruebas` | `api` | `npm ci`, lint, formato y todos los tests contra PostgreSQL 17 (el mismo de Docker) |
| `pruebas` | `web` | `npm ci`, lint, formato, tests y `npm run build` |
| `Higiene del repo` | `Archivos ignorados fuera del repo` | Que ningún archivo de `.gitignore` (por ejemplo un `.env`) esté versionado |

Acuerdo del equipo: no se mergea un PR con un check en rojo.

## Decisiones de producto

Reglas que el enunciado no fija y que decidimos nosotros:

| # | Tema | Decisión |
|---|---|---|
| D1 | Respuestas correctas | Ninguna respuesta de la API incluye `indiceCorrecto`, tampoco para el instructor (RN-02). Al editar una pregunta, el instructor vuelve a marcar la opción correcta. La calificación se hace siempre en el servidor |
| D2 | Editar un curso con estudiantes inscritos | Sin inscritos, todo se puede editar salvo el tipo de una lección. Con inscritos se pueden editar textos y video, y **agregar** lecciones al final (quien había terminado el curso vuelve a "en curso"). Borrar lecciones, reordenarlas, o tocar las preguntas o la nota mínima de un cuestionario que alguien ya rindió responde 422 `CURSO_CON_AVANCE`. El tipo de una lección (contenido o cuestionario) no se cambia nunca, haya inscritos o no: 422 `TIPO_NO_EDITABLE` |
| D3 | Curso archivado | No aparece en el catálogo y no admite inscripciones nuevas; los ya inscritos conservan el acceso y su progreso |
| D4 | Publicar un curso | Exige al menos una lección (RN-05) y que cada cuestionario tenga al menos una pregunta y nota mínima; si no, 422 |
| D5 | Desbloqueo de lecciones | Una lección es accesible si **todas** las anteriores están superadas: completada si es de contenido, aprobada si es un cuestionario |
| D6 | Sesión en el navegador | El token se guarda en `localStorage` (clave `miniaula:sesion`) y expira en 1 día |
| D7 | Categorías y niveles | Listas fijas. Categorías: `programacion`, `diseno`, `idiomas`, `negocios`, `otros`. Niveles: `basico`, `intermedio`, `avanzado` |
| D8 | Perfil | Se editan el nombre y la contraseña (pidiendo la actual); el email y el rol no se editan |

## Video

Recorrido completo de MiniAula (6:50): el proyecto levantándose con `docker compose up --build`, el flujo del
estudiante (lección bloqueada, cuestionario reprobado y luego aprobado) y el del instructor, explicado por los dos.

**[Ver el video en YouTube](https://youtu.be/foiIQjb3zxk)**
