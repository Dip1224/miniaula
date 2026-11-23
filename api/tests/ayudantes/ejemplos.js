// Validador de ejemplos de la especificación OpenAPI, escrito a mano (sin dependencias). Solo conoce las palabras
// clave de JSON Schema que usan los esquemas de la API: si aparece otra, falla en voz alta en vez de ignorarla.

const ANOTACIONES = ['description', 'example', 'examples', 'default', 'discriminator'];
const VALIDADORAS = [
  '$ref',
  'type',
  'enum',
  'const',
  'required',
  'properties',
  'additionalProperties',
].concat(
  ['items', 'minItems', 'maxItems', 'uniqueItems', 'minLength', 'maxLength', 'minimum', 'maximum'],
  ['pattern', 'format', 'oneOf', 'anyOf', 'allOf'],
);

const esObjeto = (valor) => typeof valor === 'object' && valor !== null && !Array.isArray(valor);
const TIPOS = {
  object: esObjeto,
  array: Array.isArray,
  string: (valor) => typeof valor === 'string',
  integer: Number.isInteger,
  number: (valor) => typeof valor === 'number' && Number.isFinite(valor),
  boolean: (valor) => typeof valor === 'boolean',
  null: (valor) => valor === null,
};
const FORMATOS = {
  email: (valor) => /^[^@\s]+@[^@\s]+$/.test(valor),
  uri: (valor) => URL.canParse(valor),
  'date-time': (valor) =>
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/.test(valor) &&
    !Number.isNaN(Date.parse(valor)),
};

const iguales = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function resolver(referencia, especificacion) {
  if (!referencia.startsWith('#/')) throw new Error(`$ref sin soporte: ${referencia}`);
  const destino = referencia
    .slice(2)
    .split('/')
    .reduce((nodo, clave) => nodo?.[clave], especificacion);
  if (destino === undefined) throw new Error(`$ref sin destino: ${referencia}`);
  return destino;
}

function validar(valor, esquema, especificacion, ruta, errores) {
  const falla = (mensaje) => errores.push(`${ruta || '(raíz)'}: ${mensaje}`);
  const cumple = (subesquema) =>
    validarContraEsquema(valor, subesquema, especificacion).length === 0;
  for (const clave of Object.keys(esquema)) {
    if (![...VALIDADORAS, ...ANOTACIONES].includes(clave)) {
      throw new Error(`Palabra clave sin soporte en el validador: ${clave} (${ruta || 'raíz'})`);
    }
  }
  if (esquema.$ref)
    return validar(valor, resolver(esquema.$ref, especificacion), especificacion, ruta, errores);

  esquema.allOf?.forEach((subesquema) => validar(valor, subesquema, especificacion, ruta, errores));
  if (esquema.oneOf && esquema.oneOf.filter(cumple).length !== 1)
    falla('debe cumplir exactamente una de oneOf');
  if (esquema.anyOf && !esquema.anyOf.some(cumple)) falla('no cumple ninguna de anyOf');
  if ('const' in esquema && !iguales(valor, esquema.const))
    falla(`debe ser ${JSON.stringify(esquema.const)}`);
  if (esquema.enum && !esquema.enum.some((permitido) => iguales(valor, permitido))) {
    falla(`debe ser uno de ${JSON.stringify(esquema.enum)}`);
  }
  if (esquema.type !== undefined) {
    const tipos = [esquema.type].flat();
    const desconocido = tipos.find((tipo) => !TIPOS[tipo]);
    if (desconocido) throw new Error(`type sin soporte: ${desconocido}`);
    if (!tipos.some((tipo) => TIPOS[tipo](valor))) return falla(`debe ser ${tipos.join(' o ')}`);
  }

  const { minLength, maxLength, minimum, maximum, minItems, maxItems } = esquema;
  if (typeof valor === 'string') {
    if (minLength !== undefined && [...valor].length < minLength)
      falla(`menos de ${minLength} caracteres`);
    if (maxLength !== undefined && [...valor].length > maxLength)
      falla(`más de ${maxLength} caracteres`);
    if (esquema.pattern && !new RegExp(esquema.pattern).test(valor))
      falla(`no cumple ${esquema.pattern}`);
    if (FORMATOS[esquema.format] && !FORMATOS[esquema.format](valor))
      falla(`no es ${esquema.format}`);
  }
  if (typeof valor === 'number') {
    if (minimum !== undefined && valor < minimum) falla(`menor que ${minimum}`);
    if (maximum !== undefined && valor > maximum) falla(`mayor que ${maximum}`);
  }
  if (Array.isArray(valor)) {
    if (minItems !== undefined && valor.length < minItems) falla(`menos de ${minItems} elementos`);
    if (maxItems !== undefined && valor.length > maxItems) falla(`más de ${maxItems} elementos`);
    if (esquema.uniqueItems && new Set(valor.map((e) => JSON.stringify(e))).size < valor.length)
      falla('repetidos');
    if (esquema.items)
      valor.forEach((e, i) => validar(e, esquema.items, especificacion, `${ruta}[${i}]`, errores));
  }
  if (esObjeto(valor)) {
    const propiedades = esquema.properties ?? {};
    for (const campo of esquema.required ?? []) if (!(campo in valor)) falla(`falta «${campo}»`);
    for (const [campo, subesquema] of Object.entries(propiedades)) {
      if (campo in valor)
        validar(
          valor[campo],
          subesquema,
          especificacion,
          ruta ? `${ruta}.${campo}` : campo,
          errores,
        );
    }
    if (esquema.additionalProperties === false) {
      for (const campo of Object.keys(valor))
        if (!(campo in propiedades)) falla(`campo no permitido «${campo}»`);
    }
  }
}

// Errores de `valor` contra `esquema` (lista vacía si cumple).
export function validarContraEsquema(valor, esquema, especificacion) {
  const errores = [];
  validar(valor, esquema, especificacion, '', errores);
  return errores;
}

// Los cuerpos JSON de la especificación: entradas, respuestas de cada operación (con su $ref resuelto) y las
// respuestas comunes de `components.responses`.
export function cuerposDe(especificacion) {
  const cuerpos = [];
  const agregar = (id, salida, contenido) => {
    const medio = contenido?.['application/json'];
    if (medio) cuerpos.push({ id, salida, medio });
  };
  for (const [ruta, operaciones] of Object.entries(especificacion.paths)) {
    for (const [metodo, { requestBody, responses }] of Object.entries(operaciones)) {
      const id = `${metodo.toUpperCase()} ${ruta}`;
      agregar(`${id} (entrada)`, false, requestBody?.content);
      for (const [codigo, respuesta] of Object.entries(responses)) {
        const real = respuesta.$ref ? resolver(respuesta.$ref, especificacion) : respuesta;
        agregar(`${id} ${codigo}`, true, real.content);
      }
    }
  }
  for (const [nombre, { content }] of Object.entries(especificacion.components.responses ?? {})) {
    agregar(`components.responses.${nombre}`, true, content);
  }
  return cuerpos;
}

// Los valores de ejemplo de un cuerpo: `example` o cada `value` de `examples`.
const ejemplosDe = ({ example, examples }) =>
  examples
    ? Object.entries(examples).map(([nombre, { value }]) => ({ nombre, value }))
    : example === undefined
      ? []
      : [{ nombre: 'example', value: example }];

// Ids de las entradas y respuestas de las operaciones que no traen ejemplo.
export function cuerposSinEjemplo(especificacion) {
  return cuerposDe(especificacion)
    .filter(({ id, medio }) => !id.startsWith('components.') && ejemplosDe(medio).length === 0)
    .map(({ id }) => id);
}

// Los ejemplos que no cumplen el esquema de su cuerpo, con el motivo.
export function ejemplosInvalidos(especificacion) {
  return cuerposDe(especificacion).flatMap(({ id, medio }) =>
    ejemplosDe(medio)
      .map(({ nombre, value }) => ({
        id: `${id} [${nombre}]`,
        errores: validarContraEsquema(value, medio.schema, especificacion),
      }))
      .filter(({ errores }) => errores.length > 0),
  );
}

// Claves prohibidas, a cualquier profundidad, en los ejemplos de respuesta (D1: `indiceCorrecto` no sale nunca).
export function clavesProhibidasEnRespuestas(especificacion, prohibidas) {
  const buscar = (valor, id) => {
    if (Array.isArray(valor)) return valor.flatMap((elemento) => buscar(elemento, id));
    if (!esObjeto(valor)) return [];
    return Object.entries(valor).flatMap(([clave, interior]) => [
      ...(prohibidas.includes(clave) ? [`${id}: ${clave}`] : []),
      ...buscar(interior, id),
    ]);
  };
  return cuerposDe(especificacion)
    .filter(({ salida }) => salida)
    .flatMap(({ id, medio }) => ejemplosDe(medio).flatMap(({ value }) => buscar(value, id)));
}
