// Réplica simple del footer oficial. Al integrar en el sitio se reemplaza por el componente original.
export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="footer__content">
        <div className="footer__text">
          <p className="epigrapher white">@Copyright 2021 Sanatorio Colegiales. Centro Integral de Alta Complejidad.</p>
          <p className="epigrapher white">Desarrollos en Salud SA - CUIT: 23-56236950-9</p>
        </div>
        <img className="footer__picture" src="/cv/logo-footer.svg" alt="Sanatorio Colegiales" width="71" height="73" />
      </div>
    </footer>
  );
}
