/** Iconos sencillos de trazo, decorativos (aria-hidden). */
const TRAZOS = {
  inicio: 'M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9',
  notas: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  llave: 'M14.5 9.5a4.5 4.5 0 1 1-1.3-3.2 4.5 4.5 0 0 1 1.3 3.2ZM13.2 12.8 21 20.5M17.5 17l2-2M15 14.5l2-2',
  flecha: 'M5 12h14M13 6l6 6-6 6',
  volver: 'M19 12H5M11 6l-6 6 6 6',
  bien: 'm5 12.5 4.5 4.5L19 7.5',
  mal: 'M6 6l12 12M18 6 6 18',
  reloj: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  libro: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15ZM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5',
  diana: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM12 12h.01',
  repaso: 'M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5',
  mas: 'M12 5v14M5 12h14',
} as const

export type NombreIcono = keyof typeof TRAZOS

export function Icono({ nombre, className }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg
      className={className ? `icono ${className}` : 'icono'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}

export function Logo() {
  return (
    <svg className="logo-marca" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="var(--acento)" />
      <path d="M8.5 16.5 13.5 21.5 23.5 10.5" fill="none" stroke="var(--marcador)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
