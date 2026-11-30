import Head from 'next/head';
import CvForm from '../components/CvForm';
import SiteFooter from '../components/SiteFooter';
import SiteHeader from '../components/SiteHeader';

export default function EsperamosTuCv() {
  return (
    <>
      <Head>
        <title>Esperamos tu CV | Sanatorio Colegiales</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="description"
          content="Sumate al equipo de Sanatorio Colegiales. Completá el formulario, adjuntá tu CV y postulate para trabajar con nosotros."
        />
      </Head>
      <SiteHeader overPhoto />
      <main className="cv">
        <div className="cv__container">
          <div className="cv__information">
            <div className="cv__left">
              <CvForm />
            </div>
          </div>
          <div className="cv__picture">
            {/* Foto decorativa: alt vacío */}
            <img src="/cv/foto.webp" alt="" width="735" height="1081" className="cv__image" />
            <div className="cv__position">
              <p className="title_header white" aria-hidden="true">Esperamos tu CV</p>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
