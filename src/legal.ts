/**
 * Datos del titular para el aviso legal y la política de privacidad (LSSI art. 10 y RGPD art. 13).
 * Rellénalos antes de publicar. Mientras alguno siga entre corchetes, las páginas legales lo avisan.
 */
export const TITULAR = {
  nombre: '[Nombre y apellidos o razón social]',
  nif: '[NIF]',
  domicilio: '[Domicilio completo]',
  email: '[correo de contacto]',
  dominio: 'pasa-el-test.vercel.app',
  /** Fecha de la última revisión de los textos legales. */
  actualizado: '11 de diciembre de 2026',
}

export function titularPendiente(): boolean {
  return Object.values(TITULAR).some((valor) => valor.startsWith('['))
}
