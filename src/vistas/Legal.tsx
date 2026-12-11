import { TITULAR, titularPendiente } from '../legal.ts'
import { Marca } from './Marca.tsx'

export const PAGINAS_LEGALES = [
  { id: 'aviso', titulo: 'Aviso legal' },
  { id: 'privacidad', titulo: 'Privacidad' },
  { id: 'cookies', titulo: 'Cookies' },
] as const

export function Legal({ id }: { id?: string }) {
  const pagina = PAGINAS_LEGALES.find((item) => item.id === id) ?? PAGINAS_LEGALES[0]
  return (
    <article className="legal">
      <Marca />
      <h1>{pagina.titulo}</h1>
      {titularPendiente() ? (
        <p className="aviso">Faltan los datos del titular. Se completan en src/legal.ts antes de publicar.</p>
      ) : null}
      {pagina.id === 'aviso' ? <AvisoLegal /> : null}
      {pagina.id === 'privacidad' ? <Privacidad /> : null}
      {pagina.id === 'cookies' ? <Cookies /> : null}
      <p className="suave">Última revisión: {TITULAR.actualizado}.</p>
    </article>
  )
}

function Correo() {
  return <a href={`mailto:${TITULAR.email}`}>{TITULAR.email}</a>
}

function AvisoLegal() {
  return (
    <>
      <h2>Titular</h2>
      <p>
        En cumplimiento del artículo 10 de la Ley 34/2002, de servicios de la sociedad de la información y de comercio
        electrónico (LSSI), el titular de {TITULAR.dominio} («Pasa el test») es:
      </p>
      <ul>
        <li>Titular: {TITULAR.nombre}</li>
        <li>NIF: {TITULAR.nif}</li>
        <li>Domicilio: {TITULAR.domicilio}</li>
        <li>
          Correo: <Correo />
        </li>
      </ul>

      <h2>Qué es esta web</h2>
      <p>
        Pasa el test es un banco común de preguntas tipo test para preparar oposiciones. Es gratuito y no exige
        registro. No tiene relación con ninguna administración pública ni con los tribunales de los procesos
        selectivos: las preguntas no son oficiales y pueden contener errores. Contrasta siempre con la normativa y las
        bases de cada convocatoria.
      </p>

      <h2>Preguntas que aportan los usuarios</h2>
      <p>
        Cualquier persona puede añadir preguntas. Quien las añade declara que puede publicarlas y que no infringen
        derechos de terceros (por ejemplo, la propiedad intelectual de academias o editoriales), ni contienen datos
        personales, ni contenido ilícito, ofensivo o publicitario. Lo que se añade queda visible para todos.
      </p>
      <p>
        El titular no revisa las preguntas antes de publicarlas. Si ves alguna que vulnere derechos o sea ilícita,
        escribe a <Correo /> indicando cuál es y el motivo, y se retirará en cuanto se tenga conocimiento efectivo
        (artículo 16 de la LSSI). El titular puede retirar cualquier pregunta sin previo aviso.
      </p>

      <h2>Propiedad intelectual</h2>
      <p>
        El diseño y el código de la web son del titular. Los textos legales que se citan en las preguntas (leyes,
        reglamentos, sentencias) no están sujetos a propiedad intelectual según el artículo 13 de la Ley de Propiedad
        Intelectual.
      </p>

      <h2>Responsabilidad</h2>
      <p>
        La web se ofrece tal cual. El titular no garantiza que las preguntas, las respuestas marcadas como correctas o
        las notas sean exactas, ni que el servicio esté siempre disponible, y no responde de las decisiones que se tomen
        a partir de ellas.
      </p>

      <h2>Ley aplicable</h2>
      <p>Estas condiciones se rigen por la ley española.</p>
    </>
  )
}

function Privacidad() {
  return (
    <>
      <h2>Responsable</h2>
      <p>
        {TITULAR.nombre}, NIF {TITULAR.nif}, {TITULAR.domicilio}. Contacto: <Correo />.
      </p>

      <h2>Qué datos se tratan</h2>
      <ul>
        <li>
          <strong>No hay cuentas.</strong> No se pide nombre, correo ni ningún dato para usar la web.
        </li>
        <li>
          <strong>Tu progreso se queda en tu navegador.</strong> Las notas, los fallos y el test a medias se guardan
          en el almacenamiento local de tu navegador y no se envían al servidor. Si borras los datos del sitio,
          desaparecen.
        </li>
        <li>
          <strong>Preguntas que añades.</strong> Se guardan sin asociarlas a ninguna persona. No incluyas datos
          personales en ellas.
        </li>
        <li>
          <strong>Datos técnicos.</strong> Al visitar la web, el proveedor de alojamiento registra la dirección IP, la
          fecha y la página pedida, para servir la web, evitar abusos y resolver errores.
        </li>
        <li>
          <strong>Correos.</strong> Si escribes al correo de contacto, se usa tu dirección y lo que cuentes solo para
          contestarte.
        </li>
      </ul>

      <h2>Para qué y con qué base</h2>
      <p>
        Para prestar el servicio que pides al usar la web (artículo 6.1.b del RGPD) y, en el caso de los datos
        técnicos, por el interés legítimo en mantenerla segura y funcionando (artículo 6.1.f).
      </p>

      <h2>Cuánto tiempo</h2>
      <p>
        Los registros técnicos se borran en los plazos del proveedor de alojamiento (en general, pocos días). Los
        correos, mientras haga falta para atender lo que pidas. Las preguntas, mientras la web siga activa o hasta que
        se retiren.
      </p>

      <h2>Quién más interviene</h2>
      <p>No se venden ni se ceden datos. Prestan servicio al titular, como encargados del tratamiento:</p>
      <ul>
        <li>Vercel Inc. (alojamiento de la web). Puede tratar datos en EE. UU., amparado en el Marco de Privacidad de Datos UE-EE. UU. y en cláusulas contractuales tipo.</li>
        <li>Supabase Inc. (base de datos de preguntas), con los datos alojados en la Unión Europea.</li>
      </ul>

      <h2>Tus derechos</h2>
      <p>
        Puedes pedir acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a <Correo />.
        Si crees que no se han atendido bien, puedes reclamar ante la Agencia Española de Protección de Datos
        (aepd.es).
      </p>
    </>
  )
}

function Cookies() {
  return (
    <>
      <p>
        Esta web <strong>no usa cookies</strong>, ni propias ni de terceros, ni herramientas de analítica o publicidad.
      </p>
      <p>
        Usa el almacenamiento local del navegador (localStorage y sessionStorage) solo para lo que tú pides: guardar tus
        notas, tus fallos, el test que tienes a medias y, si eres el creador, tu clave. Es almacenamiento técnico
        necesario para el servicio, exento de consentimiento según el artículo 22.2 de la LSSI, y nunca sale de tu
        navegador.
      </p>
      <p>
        Puedes borrarlo cuando quieras desde la configuración de tu navegador («Borrar datos del sitio»). Perderás tu
        progreso.
      </p>
      <p>Si algún día se añade analítica o algo que requiera consentimiento, se pedirá antes de activarlo.</p>
    </>
  )
}

export function PieLegal() {
  return (
    <footer className="pie-legal">
      {PAGINAS_LEGALES.map((pagina) => (
        <a key={pagina.id} href={`#/legal/${pagina.id}`}>
          {pagina.titulo}
        </a>
      ))}
    </footer>
  )
}
