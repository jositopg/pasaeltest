/**
 * Datos fijos de la oposición de Técnico/a de Administración General, Rama Jurídica,
 * del Cabildo Insular de Tenerife (proceso de estabilización adicional, 2023).
 * Todo sale de documentos oficiales publicados en https://sede.tenerife.es
 * (procedimiento SIA 2963539). Las URL concretas están en oposiciones/tag-cabildo-tenerife/README.md.
 */

export const OPOSICION = {
  nombre: 'Técnico/a de Administración General, Rama Jurídica · Cabildo de Tenerife',
  /**
   * Reglas genéricas de la estabilización adicional (BOP 147, 7/12/2022), base sexta g):
   * 85 preguntas, 80 evaluables y 5 de reserva, en 126 minutos. La nota sale de las 80.
   */
  preguntasExamen: 80,
  /** Base sexta e): 3 alternativas, solo una correcta. */
  numOpciones: 3,
  /**
   * Ni las bases ni las instrucciones del ejercicio prevén penalización. Las 62 notas
   * publicadas (anuncio de 17/7/2023) son múltiplos exactos de 0,125 = 10/80: los fallos no restan.
   */
  malasPorBuena: 0,
}

/** Bloques de la base de preguntas, en su orden. Cada uno, del número inicial al final (incluidos). */
export const TEMAS: { nombre: string; desde: number; hasta: number }[] = [
  { nombre: 'Cabildos insulares: organización y competencias', desde: 1, hasta: 23 },
  { nombre: 'Reglamento Orgánico del Cabildo de Tenerife (ROCIT)', desde: 24, hasta: 39 },
  { nombre: 'Procedimiento administrativo común', desde: 40, hasta: 64 },
  { nombre: 'Prevención de riesgos laborales', desde: 65, hasta: 77 },
  { nombre: 'Presupuesto y gasto de las entidades locales', desde: 78, hasta: 91 },
  { nombre: 'Empleo público', desde: 92, hasta: 116 },
  { nombre: 'Protección de datos y Esquema Nacional de Seguridad', desde: 117, hasta: 128 },
  { nombre: 'Transparencia y acceso a la información pública', desde: 129, hasta: 145 },
  { nombre: 'Igualdad entre mujeres y hombres y violencia de género', desde: 146, hasta: 152 },
  { nombre: 'Constitución, fuentes del derecho y potestad reglamentaria', desde: 153, hasta: 162 },
  { nombre: 'El acto administrativo', desde: 163, hasta: 175 },
  { nombre: 'Recursos administrativos', desde: 176, hasta: 195 },
  { nombre: 'Jurisdicción contencioso-administrativa', desde: 196, hasta: 215 },
  { nombre: 'Reglamentos y ordenanzas locales', desde: 216, hasta: 231 },
  { nombre: 'Régimen jurídico del sector público: órganos y consorcios', desde: 232, hasta: 249 },
  { nombre: 'Potestad sancionadora', desde: 250, hasta: 265 },
  { nombre: 'Intervención en la actividad privada y licencias', desde: 266, hasta: 270 },
  { nombre: 'Gestión de los servicios públicos locales', desde: 271, hasta: 280 },
  { nombre: 'Contratos del sector público: ámbito y tipos', desde: 281, hasta: 305 },
  { nombre: 'Contratos del sector público: contratistas, adjudicación y ejecución', desde: 306, hasta: 350 },
  { nombre: 'Contratos de obras, concesión, servicios y suministros', desde: 351, hasta: 359 },
  { nombre: 'Expropiación forzosa', desde: 360, hasta: 373 },
  { nombre: 'Subvenciones', desde: 374, hasta: 393 },
  { nombre: 'Relaciones entre Administraciones públicas', desde: 394, hasta: 403 },
  { nombre: 'Responsabilidad patrimonial', desde: 404, hasta: 418 },
  { nombre: 'Delitos de los funcionarios públicos', desde: 419, hasta: 438 },
  { nombre: 'Convenios, medios propios y cooperación horizontal', desde: 439, hasta: 458 },
  { nombre: 'Control interno de la actividad económico-financiera', desde: 459, hasta: 479 },
  { nombre: 'Bienes de las entidades locales', desde: 480, hasta: 500 },
]

/**
 * Plantilla oficial de respuestas del único ejercicio (13/7/2023), anuncio del Tribunal
 * Calificador de 17/7/2023. Clave: número real de la pregunta en la base; valor: letra.
 * La pregunta 95 (17 del cuestionario) se anuló por un error de transcripción y no tiene respuesta oficial.
 */
export const PLANTILLA_OFICIAL: Record<number, 'A' | 'B' | 'C'> = {
  4: 'B', 6: 'C', 12: 'C', 24: 'B', 27: 'C', 28: 'B', 29: 'B', 30: 'B', 31: 'B', 37: 'B',
  38: 'B', 48: 'B', 54: 'B', 74: 'B', 79: 'B', 83: 'A', 107: 'B', 110: 'C', 120: 'A', 124: 'C',
  130: 'B', 135: 'C', 139: 'B', 145: 'A', 152: 'B', 168: 'C', 170: 'A', 175: 'B', 178: 'C', 184: 'B',
  186: 'C', 196: 'A', 199: 'A', 201: 'A', 208: 'C', 214: 'B', 221: 'B', 226: 'B', 231: 'C', 240: 'C',
  245: 'B', 260: 'B', 268: 'C', 278: 'A', 283: 'B', 288: 'C', 292: 'C', 296: 'B', 297: 'B', 300: 'B',
  302: 'A', 304: 'C', 307: 'A', 308: 'C', 310: 'B', 315: 'A', 323: 'B', 342: 'C', 353: 'B', 371: 'A',
  374: 'B', 376: 'B', 378: 'A', 388: 'B', 390: 'B', 396: 'B', 399: 'C', 404: 'A', 405: 'A', 414: 'B',
  418: 'B', 419: 'C', 422: 'A', 431: 'C', 439: 'B', 441: 'B', 452: 'C', 463: 'C', 468: 'B', 470: 'C',
  472: 'C', 480: 'B', 486: 'B', 499: 'B',
}

/** Orden en el cuestionario del examen de cada pregunta con respuesta oficial (para citarlo). */
export const ORDEN_EN_EXAMEN: number[] = [
  4, 6, 12, 24, 27, 28, 29, 30, 31, 37, 38, 48, 54, 74, 79, 83, 95, 107, 110, 120,
  124, 130, 135, 139, 145, 152, 168, 170, 175, 178, 184, 186, 196, 199, 201, 208, 214, 221, 226, 231,
  240, 245, 260, 268, 278, 283, 288, 292, 296, 297, 300, 302, 304, 307, 308, 310, 315, 323, 342, 353,
  371, 374, 376, 378, 388, 390, 396, 399, 404, 405, 414, 418, 419, 422, 431, 439, 441, 452, 463, 468,
  470, 472, 480, 486, 499,
]

/** Erratas del Word: dos frente al PDF oficial (anuncio de 5/4/2023) y tres palabras pegadas. */
export const ERRATAS: { numero: number; antes: string; despues: string }[] = [
  { numero: 267, antes: 'se sometán', despues: 'se sometan' },
  { numero: 318, antes: 'laJunta', despues: 'la Junta' },
  { numero: 320, antes: 'ellos,expresadas', despues: 'ellos, expresadas' },
  { numero: 436, antes: '¿en que delito', despues: '¿en qué delito' },
  { numero: 439, antes: 'AdministracionesPúblicas', despues: 'Administraciones Públicas' },
]
