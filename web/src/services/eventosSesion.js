const suscritos = new Set();

export function suscribirCierre(alCerrar) {
  suscritos.add(alCerrar);
  return () => {
    suscritos.delete(alCerrar);
  };
}

export function notificarCierre() {
  for (const alCerrar of [...suscritos]) {
    alCerrar();
  }
}
