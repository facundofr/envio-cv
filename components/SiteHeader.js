import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';

// Réplica simple del menú oficial. Al integrar en el sitio se reemplaza por el componente original.
const SITE = 'https://www.sanatoriocolegiales.com.ar';
const LEFT = [
  ['INSTITUCIÓN', `${SITE}/institucion`],
  ['SERVICIOS', `${SITE}/servicios`],
  ['INVESTIGACIÓN', `${SITE}/docencia-investigacion`],
  ['PACIENTES', `${SITE}/pacientes`],
];
const RIGHT = [
  ['ESPERAMOS TU CV', '/esperamos-tu-cv'],
  ['TURNOS', `${SITE}/turnos`],
  ['CENTRO MÉDICO', 'https://centromedico.sanatoriocolegiales.com.ar/'],
];

const Links = ({ items, current }) => items.map(([label, href]) => (
  <li key={label}>
    <a className="info" href={href} aria-current={href === current ? 'page' : undefined}>{label}</a>
  </li>
));

export default function SiteHeader({ overPhoto = false }) {
  const { pathname } = useRouter();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const classes = ['navbar', overPhoto && 'navbar--photo', scrolled && 'navbar--scrolled', open && 'navbar--open'];
  return (
    <header>
      <nav className={classes.filter(Boolean).join(' ')} aria-label="Principal">
        <ul className="navbar_menu navbar_menu--left"><Links items={LEFT} current={pathname} /></ul>
        <a className="navbar_logo" href={SITE} aria-label="Sanatorio Colegiales, inicio" />
        <ul className="navbar_menu navbar_menu--right"><Links items={RIGHT} current={pathname} /></ul>
        <button
          type="button"
          className="navbar_toggle"
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setOpen(!open)}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            {open ? <path d="M3 3l12 12M15 3L3 15" /> : <path d="M1 3h16M1 9h16M1 15h16" />}
          </svg>
        </button>
        <ul id="menu-mobile" className="navbar_mobile" hidden={!open}><Links items={[...LEFT, ...RIGHT]} current={pathname} /></ul>
      </nav>
    </header>
  );
}
