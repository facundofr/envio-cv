import Head from 'next/head';
import Link from 'next/link';
import SiteFooter from '../components/SiteFooter';
import SiteHeader from '../components/SiteHeader';
import { RETENTION_MONTHS } from '../lib/cv/fields.js';

// Texto base pendiente de revisión por el área legal antes de publicar.
export default function PrivacidadPostulantes() {
  return (
    <>
      <Head>
        <title>Datos personales de postulantes | Sanatorio Colegiales</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
      </Head>
      <SiteHeader />
      <main className="cv cv-legal">
        <h1 className="title_section blue-dark">Datos personales de postulantes</h1>
        <h2 className="subtitle aqua-marine">Responsable</h2>
        <p>Sanatorio Colegiales (Desarrollos en Salud SA), Ciudad Autónoma de Buenos Aires.</p>
        <h2 className="subtitle aqua-marine">Para qué usamos tus datos</h2>
        <p>
          Usamos los datos y el CV que nos enviás únicamente para procesos de búsqueda y selección de personal. Accede
          a ellos el equipo de Recursos Humanos y quienes participan de la selección.
        </p>
        <h2 className="subtitle aqua-marine">Datos obligatorios</h2>
        <p>
          Postularte es voluntario. Los campos marcados con asterisco son necesarios para evaluar tu postulación: si
          no los completás o no son exactos, no vamos a poder considerarla.
        </p>
        <h2 className="subtitle aqua-marine">Dónde se guardan y por cuánto tiempo</h2>
        <p>
          Se almacenan con acceso restringido en servicios de Google, que pueden estar ubicados fuera de la Argentina.
          Los conservamos hasta {RETENTION_MONTHS} meses desde tu postulación y después los eliminamos.
        </p>
        <h2 className="subtitle aqua-marine">Tus derechos</h2>
        <p>
          Podés pedir el acceso, la rectificación, la actualización o la supresión de tus datos, o retirar tu
          consentimiento, escribiendo a{' '}
          <a href="mailto:info@sanatoriocolegiales.com.ar">info@sanatoriocolegiales.com.ar</a>.
        </p>
        <p>
          La Agencia de Acceso a la Información Pública, en su carácter de órgano de control de la Ley 25.326, tiene
          la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos
          por incumplimiento de las normas vigentes en materia de protección de datos personales.
        </p>
        <Link href="/esperamos-tu-cv" className="btn info btn-blue">
          Volver al formulario
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
