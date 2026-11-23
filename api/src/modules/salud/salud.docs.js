export const paths = {
  '/health': {
    get: {
      tags: ['Salud'],
      summary: 'Comprueba que la API está viva',
      description: 'No consulta la base de datos.',
      responses: {
        200: {
          description: 'La API responde',
          content: {
            'application/json': {
              example: { status: 'ok' },
              schema: {
                type: 'object',
                properties: { status: { type: 'string', example: 'ok' } },
                required: ['status'],
              },
            },
          },
        },
      },
    },
  },
};
