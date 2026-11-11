import { afterEach, describe, expect, it } from 'vitest';
import { sesionDePrueba, tokenDePrueba, usuarioDePrueba } from '../pruebas/tokenDePrueba.js';
import {
  CLAVE_SESION,
  borrarSesion,
  esUsuarioValido,
  guardarSesion,
  leerSesion,
  revisarSesion,
  vencimientoDe,
} from './sesionGuardada.js';

function almacenCon(valor) {
  const datos = new Map(valor === undefined ? [] : [[CLAVE_SESION, valor]]);
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, texto) => datos.set(clave, String(texto)),
    removeItem: (clave) => datos.delete(clave),
    tiene: (clave) => datos.has(clave),
  };
}

function almacenConSesion(sesion) {
  return almacenCon(JSON.stringify(sesion));
}

function esperarDescartada(almacen) {
  expect(revisarSesion({ almacen })).toEqual({ sesion: null, descartada: true });
  expect(almacen.tiene(CLAVE_SESION)).toBe(false);
}

describe('revisarSesion', () => {
  it('sin nada guardado devuelve null y no descarta nada', () => {
    expect(revisarSesion({ almacen: almacenCon() })).toEqual({ sesion: null, descartada: false });
  });

  it('una sesión válida se lee igual', () => {
    const sesion = sesionDePrueba();

    expect(revisarSesion({ almacen: almacenConSesion(sesion) })).toEqual({
      sesion,
      descartada: false,
    });
  });

  it('un JSON corrupto se descarta y se borra', () => {
    esperarDescartada(almacenCon('{"token":'));
  });

  it('un token vencido se descarta y se borra', () => {
    esperarDescartada(almacenConSesion(sesionDePrueba({ venceEn: Date.now() - 1000 })));
  });

  it('un token sin exp se descarta', () => {
    const usuario = usuarioDePrueba();
    const token = tokenDePrueba({ sub: '1', rol: 'estudiante' });

    esperarDescartada(almacenConSesion({ token, usuario }));
  });

  it('un token de 2 partes se descarta', () => {
    const { token, usuario } = sesionDePrueba();
    const dosPartes = token.split('.').slice(0, 2).join('.');

    esperarDescartada(almacenConSesion({ token: dosPartes, usuario }));
  });

  it('una sesión sin token o sin usuario se descarta', () => {
    const { token, usuario } = sesionDePrueba();

    esperarDescartada(almacenConSesion({ usuario }));
    esperarDescartada(almacenConSesion({ token }));
  });

  it('un usuario con rol fuera de la lista se descarta', () => {
    const { token } = sesionDePrueba();

    esperarDescartada(almacenConSesion({ token, usuario: usuarioDePrueba({ rol: 'admin' }) }));
  });

  it('un usuario cuyo id no es el del token se descarta', () => {
    const { token } = sesionDePrueba();

    esperarDescartada(almacenConSesion({ token, usuario: usuarioDePrueba({ id: 2 }) }));
  });

  it('un usuario cuyo rol no es el del token se descarta', () => {
    const { token } = sesionDePrueba();

    esperarDescartada(almacenConSesion({ token, usuario: usuarioDePrueba({ rol: 'instructor' }) }));
  });

  it.each([
    ['nombre que no es texto', { nombre: {} }],
    ['creadoEn que no es fecha', { creadoEn: 'ayer' }],
    ['un campo de más', { extra: 'no' }],
  ])('un usuario con %s se descarta', (_caso, cambios) => {
    const { token } = sesionDePrueba();

    esperarDescartada(almacenConSesion({ token, usuario: usuarioDePrueba(cambios) }));
  });

  it('un usuario sin email se descarta', () => {
    const { token, usuario } = sesionDePrueba();
    const { email: _email, ...sinEmail } = usuario;

    esperarDescartada(almacenConSesion({ token, usuario: sinEmail }));
  });

  it('lee un payload cuyo base64url tiene - o _', () => {
    const usuario = usuarioDePrueba({ nombre: 'Ñandú ~~~ >>> ???' });
    const exp = Math.floor((Date.now() + 3_600_000) / 1000);
    const conCaracteresUrl = (relleno) =>
      tokenDePrueba({ sub: '1', rol: 'estudiante', exp, relleno });
    const token = ['~~~>>>', '???>>>', 'ÿÿÿ', '>>>?'].map(conCaracteresUrl).find((candidato) => {
      const payload = candidato.split('.')[1];
      return payload.includes('-') || payload.includes('_');
    });

    expect(token).toBeDefined();
    expect(revisarSesion({ almacen: almacenConSesion({ token, usuario }) }).sesion).toEqual({
      token,
      usuario,
    });
  });

  it('un almacén que lanza al leer devuelve null sin lanzar', () => {
    const almacen = {
      getItem: () => {
        throw new Error('bloqueado');
      },
    };

    expect(revisarSesion({ almacen })).toEqual({ sesion: null, descartada: false });
  });

  describe('con el almacén por defecto bloqueado', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

    afterEach(() => {
      if (original) {
        Object.defineProperty(globalThis, 'localStorage', original);
      } else {
        delete globalThis.localStorage;
      }
    });

    it('devuelve null sin lanzar', () => {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get() {
          throw new Error('SecurityError');
        },
      });

      expect(revisarSesion()).toEqual({ sesion: null, descartada: false });
      expect(leerSesion()).toBeNull();
      expect(() => guardarSesion(sesionDePrueba())).not.toThrow();
      expect(() => borrarSesion()).not.toThrow();
    });
  });
});

describe('guardarSesion y borrarSesion', () => {
  it('guardan y borran en la clave miniaula:sesion', () => {
    const almacen = almacenCon();
    const sesion = sesionDePrueba();

    guardarSesion(sesion, { almacen });
    expect(leerSesion({ almacen })).toEqual(sesion);

    borrarSesion({ almacen });
    expect(almacen.tiene(CLAVE_SESION)).toBe(false);
  });
});

describe('esUsuarioValido', () => {
  it('acepta el usuario que devuelve la API', () => {
    expect(esUsuarioValido(usuarioDePrueba())).toBe(true);
  });

  it.each([null, 'texto', [], { id: 1 }])('rechaza %j', (valor) => {
    expect(esUsuarioValido(valor)).toBe(false);
  });
});

describe('vencimientoDe', () => {
  it('devuelve exp en milisegundos', () => {
    expect(vencimientoDe(tokenDePrueba({ exp: 2_000_000_000 }))).toBe(2_000_000_000_000);
  });

  it.each(['abc', '', tokenDePrueba({ sub: '1' })])('devuelve null para %j', (token) => {
    expect(vencimientoDe(token)).toBeNull();
  });
});
