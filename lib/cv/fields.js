import { ZONAS } from './zonas.js';

// ÚNICA definición de los campos: la usan el formulario, el servidor y la planilla.
// Textos, orden y obligatoriedad copiados tal cual del Google Forms original.
// type: text | email | tel | textarea | select | file

const PUESTOS = [
  'Administrativo de Admisión',
  'Administrativo de Calidad de Servicio',
  'Analista de Convenios y Contrataciones',
  'Admistración y Finanzas',
  'Analista',
  'Analista Junior de Administración de Personal',
  'Arquitecto',
  'Asistencial (Técnicos varios)',
  'Auxiliar de Enfermería',
  'Ayudante de cocina',
  'Brand Manager',
  'Bioquímico/a',
  'Camillero',
  'Controller',
  'Ejecutivo/a de Cuentas',
  'Enfermería',
  'Extraccionista',
  'Especialista de Administración de Personal',
  'Facturista',
  'Farmacia',
  'Gerente Prestacional',
  'HRBP',
  'Instrumentación quirúrgica',
  'Laboratorio - Bacteriología',
  'Jefe de Diseño y Contenidos',
  'Jefe/a de Pagos',
  'Kinesiólogo/a',
  'Mantenimiento/Obras/Albañil',
  'Marketing',
  'Médico/a',
  'Mucama - Hotelería',
  'Limpieza/Maestranza/Operarios',
  'Operador/a Telefónico/a',
  'Otra área/No estoy segura',
  'Programador - IT',
  'Project Management',
  'Recepción',
  'Recursos Humanos',
  'Secretaria de Gerencia',
  'Sistemas / IT',
  'Supervisor/a de Admisión',
  'Tecnico/a de Diagnóstico por Imágenes',
  'Técnica/o en Farmacia',
  'Técnica/o de Prácticas Cardiológicas',
  'Técnica/o en Bioingeniería',
  'Técnica/o en Esterilización',
  'Técnica/o en Hemoterapia',
  'Técnica/o en Laboratorio',
  'Vendedores Retail',
  'Vendedores Corporativos',
  'Médico Laboral y Psiquiátra',
  'Líder de Comunicación',
  'Diseñador/a Gráfico/a Sr.',
];

const FORMACION = [
  'Primario completo',
  'Secundario en curso',
  'Secundario completo',
  'Terciario en curso',
  'Terciario graduado',
  'Universitario en curso',
  'Universitario graduado',
  'Posgrado / Maestría / Doctorado en curso',
  'Posgrado / Maestría / Doctorado graduado',
];

// PENDIENTE: en el original son desplegables, pero sus opciones no están en las capturas.
// Mientras la lista esté vacía se muestran como texto libre obligatorio.
// Al completarla pasan solos a desplegable.
const SITUACION_LABORAL = [];
const COMO_LLEGASTE = [];

const choice = (name, label, options) => (options.length
  ? { name, label, type: 'select', required: true, max: 120, options }
  : { name, label, type: 'text', required: true, max: 120, pending: true });

export const FILE_RULES = {
  maxBytes: 10 * 1024 * 1024,
  maxLabel: '10 MB',
  accept: '.pdf,application/pdf',
  help: 'Solo PDF. Máximo 10 MB.',
};

export const FIELDS = [
  { name: 'nombre', label: 'Nombre completo', type: 'text', required: true, max: 120, autoComplete: 'name' },
  { name: 'email', label: 'Correo electrónico', type: 'email', required: true, max: 254, autoComplete: 'email' },
  { name: 'telefono', label: 'Teléfono de contacto', type: 'tel', required: true, max: 30, autoComplete: 'tel', help: 'Con código de área. Ejemplo: 11 2345 6789' },
  choice('zona', 'Zona de residencia', ZONAS),
  choice('puesto', 'Puesto/s de interés', PUESTOS),
  choice('formacion', 'Formación académica', FORMACION),
  choice('situacion', '¿Cual es tu situación laboral actual?', SITUACION_LABORAL),
  { name: 'cv', label: 'Adjunte su CV', type: 'file', required: true, help: FILE_RULES.help },
  choice('origen', '¿Cómo llegaste a nosotros?', COMO_LLEGASTE),
  { name: 'comentarios', label: 'Comentarios y/o observaciones', type: 'textarea', required: false, max: 3000 },
];

/** Campos de datos, sin el archivo. */
export const DATA_FIELDS = FIELDS.filter((f) => f.type !== 'file');

export const CONSENT_VERSION = '2026-11-30';
export const RETENTION_MONTHS = 12;
