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

## Decisiones de producto

Reglas que el enunciado no fija y que decidimos nosotros:

| # | Tema | Decisión |
|---|---|---|
| D1 | Respuestas correctas | Ninguna respuesta de la API incluye `indiceCorrecto`, tampoco para el instructor (RN-02). Al editar una pregunta, el instructor vuelve a marcar la opción correcta. La calificación se hace siempre en el servidor |
| D2 | Editar un curso con estudiantes inscritos | Sin inscritos, todo se puede editar. Con inscritos se pueden editar textos y video, y **agregar** lecciones al final (quien había terminado el curso vuelve a "en curso"). Borrar lecciones, reordenarlas, cambiar su tipo, o tocar las preguntas o la nota mínima de un cuestionario que alguien ya rindió responde 422 `CURSO_CON_AVANCE` |
| D3 | Curso archivado | No aparece en el catálogo y no admite inscripciones nuevas; los ya inscritos conservan el acceso y su progreso |
| D4 | Publicar un curso | Exige al menos una lección (RN-05) y que cada cuestionario tenga al menos una pregunta y nota mínima; si no, 422 |
| D5 | Desbloqueo de lecciones | Una lección es accesible si **todas** las anteriores están superadas: completada si es de contenido, aprobada si es un cuestionario |
| D6 | Sesión en el navegador | El token se guarda en `localStorage` (clave `miniaula:sesion`) y expira en 1 día |
| D7 | Categorías y niveles | Listas fijas. Categorías: `programacion`, `diseno`, `idiomas`, `negocios`, `otros`. Niveles: `basico`, `intermedio`, `avanzado` |
| D8 | Perfil | Se editan el nombre y la contraseña (pidiendo la actual); el email y el rol no se editan |

## Video

> Se agrega al final del proyecto.
