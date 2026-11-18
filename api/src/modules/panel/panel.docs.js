const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

const ejemplo = {
  cursoId: 1,
  inscritos: 6,
  completados: 1,
  progresoPromedio: 38,
  notaPromedio: 68,
  sinEmpezar: 2,
  leccionDondeSeDetienen: { id: 2, titulo: 'Primer cuestionario', orden: 2, estudiantes: 2 },
  cuestionarios: [
    { id: 2, titulo: 'Primer cuestionario', rendidos: 3, aprobados: 2, notaPromedio: 60 },
    { id: 4, titulo: 'Cuestionario final', rendidos: 1, aprobados: 1, notaPromedio: 90 },
  ],
  lecciones: [
    { id: 1, titulo: 'Qué es Node', orden: 1, estudiantes: 0 },
    { id: 2, titulo: 'Primer cuestionario', orden: 2, estudiantes: 2 },
    { id: 3, titulo: 'Módulos', orden: 3, estudiantes: 0 },
    { id: 4, titulo: 'Cuestionario final', orden: 4, estudiantes: 1 },
  ],
};

export const paths = {
  '/instructor/cursos/{id}/resumen': {
    get: {
      tags: ['Panel'],
      summary: 'Panel del curso (RF-16)',
      description:
        'Solo el instructor dueño, en cualquier estado del curso. La población son las inscripciones del curso. Cada inscrito está en uno de tres grupos: completó (todas las lecciones superadas), sin empezar (ningún progreso) o detenido (empezó y no terminó; se cuenta en su primera lección no superada). Por eso `completados + sinEmpezar + suma de lecciones[].estudiantes = inscritos`. Los promedios son enteros con redondeo. Sin inscritos, los conteos van en 0 y los promedios y `leccionDondeSeDetienen` en null. No trae datos personales de los estudiantes.',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          description: 'Id del curso',
          schema: { type: 'integer', minimum: 1, maximum: 2147483647 },
        },
      ],
      responses: {
        200: {
          description: 'Resumen del curso',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ResumenPanel' },
              example: ejemplo,
            },
          },
        },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('SinPermiso'),
        404: respuesta('NoEncontrado'),
      },
    },
  },
};
