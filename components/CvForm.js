import { useEffect, useRef, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { DATA_FIELDS, FIELDS, FILE_RULES } from '../lib/cv/fields.js';
import { validateField, validateFileMeta } from '../lib/cv/validation.js';

const CONSENT_ERROR = 'Necesitamos tu consentimiento para recibir la postulación';
// Orden visual: react-hook-form enfoca por orden de registro, que no coincide.
const FOCUS_ORDER = [...FIELDS.map((f) => f.name), 'consent'];
const DEFAULTS = {
  ...Object.fromEntries(DATA_FIELDS.map((f) => [f.name, ''])),
  cv: null,
  consent: false,
  website: '',
};

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const toBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

// Bloques visuales, como en /contacto. Un campo que no esté listado cae en el último.
const GROUPS = [
  ['DATOS PERSONALES', ['nombre', 'email', 'telefono', 'zona']],
  ['PERFIL LABORAL', ['puesto', 'formacion', 'situacion']],
  ['TU POSTULACIÓN', null],
].map(([title, names], _, all) => [title, FIELDS.filter((f) => (names
  ? names.includes(f.name)
  : !all.some(([, n]) => n?.includes(f.name))))]);

const ICONS = {
  nombre: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20.5c0-3.6 3.6-6 8-6s8 2.4 8 6',
  email: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 7.5 12 13.5l8.5-6',
  telefono: 'M6.5 3.5h2.7l1.6 4.2-2 1.6a12 12 0 0 0 5.9 5.9l1.6-2 4.2 1.6v2.7a2 2 0 0 1-2.2 2C10.7 19 5 13.3 4.5 5.7a2 2 0 0 1 2-2.2z',
  zona: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  puesto: 'M5 8h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM8.5 8V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3 13h18',
  formacion: 'M12 5 2 9.5 12 14l10-4.5L12 5zM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5',
  situacion: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
  cv: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4',
  origen: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5 5-2z',
  comentarios: 'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
};

function Icon({ name }) {
  return ICONS[name] ? (
    <svg className="cv__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  ) : null;
}

const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

function FieldError({ id, error }) {
  return error ? <span id={id} className="incident_error button">{error.message}</span> : null;
}

function Field({ field, register, error, disabled }) {
  const id = `cv-${field.name}`;
  const describedBy = [field.help && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  const props = {
    ...register(field.name, { validate: (v) => validateField(field, v) }),
    id,
    className: `info ${error ? 'incident_input-error' : 'incident_input-normal'}`,
    autoComplete: field.autoComplete,
    maxLength: field.type === 'select' ? undefined : field.max,
    readOnly: field.type === 'select' ? undefined : disabled,
    'aria-required': field.required,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy,
  };
  return (
    <div className="cv__field">
      <label htmlFor={id} className="info dark-medium"><Icon name={field.name} /><span>{field.label}{field.required && '*'}</span></label>
      {field.type === 'textarea' && <textarea {...props} rows={6} />}
      {field.type === 'select' && (
        <select {...props}>
          <option value="">Elegí una opción</option>
          {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )}
      {!['textarea', 'select'].includes(field.type) && <input {...props} type={field.type} />}
      {field.help && <p id={`${id}-ayuda`} className="button dark-medium">{field.help}</p>}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

function FileField({ config, control, disabled }) {
  const { field, fieldState: { error } } = useController({ name: config.name, control, rules: { validate: validateFileMeta } });
  const inputRef = useRef(null);
  const file = field.value;

  const onChange = (e) => {
    const next = e.target.files[0];
    // Se limpia para poder volver a elegir el mismo archivo. Cancelar no borra el actual.
    e.target.value = '';
    if (next) field.onChange(next);
  };

  return (
    <div className="cv__field">
      <label htmlFor="cv-archivo" className="info dark-medium"><Icon name={config.name} /><span>{config.label}*</span></label>
      <div className={`cv__file ${error ? 'incident_input-error' : 'incident_input-normal'}`}>
        <input
          ref={(el) => { inputRef.current = el; field.ref(el); }}
          id="cv-archivo"
          type="file"
          className="cv__file-input"
          accept={FILE_RULES.accept}
          onChange={onChange}
          onBlur={field.onBlur}
          disabled={disabled}
          aria-required="true"
          aria-invalid={Boolean(error)}
          aria-describedby={`cv-archivo-ayuda cv-archivo-nombre${error ? ' cv-archivo-error' : ''}`}
        />
        <span id="cv-archivo-nombre" className="info cv__file-name" aria-live="polite">
          {file ? `${file.name} (${formatSize(file.size)})` : 'Ningún archivo elegido'}
        </span>
        <span className="cv__file-actions">
          <label htmlFor="cv-archivo" className="btn button btn-blue cv__file-pick" aria-hidden="true">
            {file ? 'Reemplazar' : 'Elegir archivo'}
          </label>
          {file && (
            <button
              type="button"
              className="btn button btn-blue"
              disabled={disabled}
              onClick={() => { field.onChange(null); inputRef.current?.focus(); }}
            >
              Quitar
            </button>
          )}
        </span>
      </div>
      <p id="cv-archivo-ayuda" className="button dark-medium">{config.help}</p>
      <FieldError id="cv-archivo-error" error={error} />
    </div>
  );
}

export default function CvForm() {
  const { register, control, handleSubmit, setError, setFocus, reset, formState: { errors } } = useForm({ defaultValues: DEFAULTS, shouldFocusError: false });
  const [status, setStatus] = useState('idle'); // idle | sending | done
  const [formError, setFormError] = useState('');
  const submissionId = useRef(null);
  const startedAt = useRef(0);
  const sending = useRef(false);
  const doneRef = useRef(null);

  useEffect(() => { startedAt.current = Date.now(); }, []);
  useEffect(() => {
    if (status !== 'done') return;
    doneRef.current?.focus({ preventScroll: true });
    doneRef.current?.scrollIntoView({ block: 'center' });
  }, [status]);

  const focusFirst = (invalid) => {
    const name = FOCUS_ORDER.find((n) => invalid[n]);
    if (name) setTimeout(() => setFocus(name));
  };

  const onValid = async ({ cv, consent, website, ...data }) => {
    if (sending.current) return; // Evita el doble envío antes de que React bloquee el botón.
    sending.current = true;
    setStatus('sending');
    setFormError('');
    // El mismo ID en cada reintento: si el primero llegó, no se duplica.
    submissionId.current ??= newId();
    let ok = false;
    try {
      const base64 = await toBase64(cv);
      const res = await fetch('/api/cv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: submissionId.current,
          data,
          consent,
          website,
          elapsedMs: Date.now() - startedAt.current,
          file: { name: cv.name, base64 },
        }),
      });
      const result = await res.json().catch(() => null);
      ok = res.ok && result?.ok === true;
      if (!ok) {
        const entries = Object.entries(result?.errors ?? {});
        entries.forEach(([name, message]) => setError(name, { type: 'server', message }));
        focusFirst(result?.errors ?? {});
        setFormError(result?.message ?? (res.status === 413
          ? 'El archivo es demasiado grande'
          : 'No pudimos registrar tu postulación. Tus datos siguen cargados: probá de nuevo'));
      }
    } catch {
      setFormError('No pudimos conectarnos. Revisá tu conexión y probá de nuevo: tus datos siguen cargados');
    }
    sending.current = false;
    if (ok) {
      submissionId.current = null;
      reset(DEFAULTS);
    }
    setStatus(ok ? 'done' : 'idle');
  };

  if (status === 'done') {
    return (
      <div ref={doneRef} tabIndex={-1} role="status" className="cv__done">
        <h1 className="title_section blue-dark">¡Gracias por postularte!</h1>
        <p className="info dark-medium">Recibimos tus datos y tu CV correctamente.</p>
        <button
          type="button"
          className="btn info btn-blue"
          onClick={() => { startedAt.current = Date.now(); setStatus('idle'); }}
        >
          Enviar otra postulación
        </button>
      </div>
    );
  }

  const busy = status === 'sending';
  return (
    <>
      <h1 className="title_section blue-dark">Esperamos tu CV</h1>
      <p className="info dark-medium">Sumate a nuestro equipo.</p>
      <form onSubmit={handleSubmit(onValid, focusFirst)} noValidate aria-busy={busy} className="cv__form">
        <p className="button italic gray-medium cv__required">*indica que el campo es obligatorio</p>
        {GROUPS.map(([title, fields], n) => (
          <fieldset key={title} className={`cv__group${n === GROUPS.length - 1 ? ' cv__group--last' : ''}`}>
            <legend className="subtitle aqua-marine">{title}</legend>
            <div className="cv__fields">
              {fields.map((f) => (f.type === 'file'
                ? <FileField key={f.name} config={f} control={control} disabled={busy} />
                : <Field key={f.name} field={f} register={register} error={errors[f.name]} disabled={busy} />))}
            </div>
          </fieldset>
        ))}

        <div className="cv__trap" aria-hidden="true">
          <label htmlFor="cv-website">No completar este campo</label>
          <input id="cv-website" type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </div>

        <div className="cv__end">
          <div className="cv__field">
            <div className="cv__consent">
              <input
                id="cv-consent"
                type="checkbox"
                {...register('consent', { validate: (v) => v === true || CONSENT_ERROR })}
                aria-required="true"
                aria-invalid={Boolean(errors.consent)}
                aria-describedby={errors.consent ? 'cv-consent-error' : undefined}
              />
              <label htmlFor="cv-consent" className="button dark-medium">
                Acepto que Sanatorio Colegiales use mis datos y mi CV para procesos de selección, según la{' '}
                <a href="/privacidad-postulantes" target="_blank" rel="noopener">
                  política de datos personales de postulantes (se abre en otra pestaña)
                </a>.*
              </label>
            </div>
            <FieldError id="cv-consent-error" error={errors.consent} />
          </div>

          <div role="alert" className="incident_error info cv__form-error">{formError}</div>
          <button type="submit" className="btn info btn-blue cv__submit" disabled={busy}>
            {busy ? 'ENVIANDO…' : 'ENVIAR'}
          </button>
          <p className="visually-hidden" role="status">{busy ? 'Enviando tu postulación' : ''}</p>
        </div>
      </form>
    </>
  );
}
