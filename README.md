# Esperamos tu CV – Sanatorio Colegiales

Formulario de postulación en React (Next.js, Pages Router). Guarda los datos en Google Sheets y el CV, en PDF, en una carpeta privada de Google Drive.

```
Formulario → /api/cv (valida y firma) → Apps Script (verifica la firma) → Drive + Sheets
```

## Probar el formulario

```
npm install
npm run dev
```

Abrir http://localhost:3000/esperamos-tu-cv. Sin la conexión a Google configurada, el envío muestra un error: nunca simula un éxito.

## Conectar con Google

Sirve cualquier cuenta de Google, con o sin Workspace. La planilla y los CV quedan a nombre de la cuenta que haga estos pasos, y ocupan su espacio de Drive. Se hace una sola vez, en unos 5 minutos.

1. Entrar a https://script.google.com con esa cuenta y crear un **Nuevo proyecto**.
2. Borrar lo que aparece en el editor, pegar todo el contenido de `apps-script/Code.gs` y guardar.
3. Arriba, elegir la función **instalar** y tocar **Ejecutar**. Aceptar los permisos. Si aparece "Google no verificó esta aplicación", es porque el script es propio: Configuración avanzada → Ir al proyecto. Crea la planilla, la carpeta privada y el secreto.
4. **Implementar → Nueva implementación → Aplicación web.** Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier persona**. Copiar la URL que termina en `/exec`. Ese acceso solo permite llamar al script: sin la firma, no guarda ni muestra datos.
5. En **Configuración del proyecto → Propiedades del script**, copiar el valor de `CV_HMAC_SECRET`.
6. En la carpeta del proyecto, ejecutar `npm run conectar` y pegar los dos datos. Comprueba la conexión real y, si funciona, guarda la configuración y muestra los enlaces a la planilla y la carpeta.
7. Reiniciar el sitio y enviar una postulación de prueba.

Para que RR.HH. vea las postulaciones, compartir la planilla y la carpeta con personas concretas. No usar "cualquier persona con el enlace": los CV quedarían públicos.

Si después se modifica `Code.gs`: Implementar → Gestionar implementaciones → editar → Nueva versión. Así se conserva la URL.

## Cambiar los campos

Se editan en `lib/cv/fields.js`. El formulario, el servidor y la planilla toman la lista de ahí, y la planilla agrega sola las columnas nuevas. Si se cambia una etiqueta después de publicar, se crea otra columna. Las pruebas usan los campos actuales: actualizarlas junto con la lista.

## Publicar

Necesita un servidor con Node.js 20.9 o superior. No funciona en un hosting solo de archivos estáticos.

```
npm ci
npm run build
npm start
```

Con Apache delante: definir `CV_TRUST_PROXY=1` y permitir cuerpos de al menos 14 MB (`LimitRequestBody 14680064`).

### Antes de publicar

- [ ] Opciones de situación laboral y cómo llegaste: completar `SITUACION_LABORAL` y `COMO_LLEGASTE` en `lib/cv/fields.js`. Hasta entonces son texto libre
- [ ] Prueba real, también con un archivo de 10 MB: la fila aparece, el CV abre y su enlace no abre sin sesión
- [ ] Texto de privacidad revisado por Legales (`pages/privacidad-postulantes.js`)
- [ ] Plazo de conservación confirmado. El texto promete 12 meses: ejecutar `activarLimpieza` en Apps Script para cumplirlo

## Integrar en el sitio oficial

El sitio usa Next.js Pages Router y react-hook-form.

1. Copiar `components/CvForm.js`, `lib/cv`, `pages/api/cv.js`, `pages/esperamos-tu-cv.js`, `pages/privacidad-postulantes.js`, `styles/cv.css` y `public/cv`.
2. No copiar `styles/site.css`, `SiteHeader.js` ni `SiteFooter.js`: usar los del sitio.
3. En los textos del menú, en español e inglés, cambiar el ítem `contact`: etiqueta "ESPERAMOS TU CV" y enlace `esperamos-tu-cv`. La página `/contacto` queda como está.

## Pruebas

`npm test` ejecuta las validaciones y el `Code.gs` real sobre un emulador local de Google.
