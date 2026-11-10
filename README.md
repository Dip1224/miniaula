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

> Se completa durante el proyecto. El objetivo es que todo levante con un solo comando, sin instalar nada más que
> Docker:

```bash
docker compose up --build
```

## Variables de entorno

> Se completa durante el proyecto. La lista está en `.env.example`.

## Usuarios de prueba

> Se completa durante el proyecto.

## Documentación de la API

> Se completa durante el proyecto: Swagger en `/api/docs`.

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
