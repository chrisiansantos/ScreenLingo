# ScreenLingo

Extensión de Google Chrome (Manifest V3) inspirada en Recortes de Windows (`Win + Shift + S`) para seleccionar cualquier región de una página web, extraer texto mediante OCR local (incluso dentro de imágenes, canvas o iframes) y traducirlo automáticamente del inglés al español.

## Compilación

```bash
npm install
npm run verify
```

La versión lista para Chrome se genera en `dist/`.

## Instalación en Chrome

1. Abre `chrome://extensions/` en Google Chrome.
2. Activa el **Modo de desarrollador** (esquina superior derecha).
3. Pulsa **Cargar descomprimida** y selecciona la carpeta `dist/`.

## Uso

1. Pulsa el icono de **ScreenLingo** en la barra de Chrome (o el atajo `Alt + Shift + S`).
2. Arrastra sobre la página para seleccionar el área rectangular que deseas capturar (pulsa `Esc` o **Cancelar** para salir).
3. Se abrirá la ventana flotante de **ScreenLingo** con el texto original detectado y su traducción al español, con botones para copiar original, copiar traducción, repetir traducción, hacer una nueva captura o cerrar.

## Tecnologías

- **Chrome Extensions Manifest V3** (`activeTab`, `scripting`, `offscreen`, `captureVisibleTab`).
- **TypeScript + esbuild** con interfaz aislada en Shadow DOM.
- **Tesseract.js (WASM LSTM)** empaquetado localmente con modelo `eng.traineddata.gz` (`4.0.0_best_int`) en un Offscreen Document.
- **Traducción EN → ES independiente del OCR**: intenta primero el traductor local nativo de Chrome (`Translator` API si está disponible); si no, usa el endpoint público de Google Translate y, como respaldo, MyMemory API.

## Privacidad y limitaciones

- **Imágenes 100% locales**: las capturas de pantalla nunca salen de tu navegador; el recorte, preprocesamiento y OCR se ejecutan localmente en el Offscreen Document.
- **Traducción externa gratuita**: cuando Chrome no dispone de traducción local integrada, únicamente se envía el texto extraído (nunca la imagen) a un servicio público gratuito sin clave API. Estos servicios gratuitos requieren conexión a internet y pueden aplicar límites de uso temporal (por ejemplo, MyMemory limita a ~5,000 caracteres/día sin clave). Si la traducción falla, el texto OCR se conserva visible y copiable.
- **Restricciones de Chrome**: Chrome impide inyectar overlays o capturar páginas internas (`chrome://`, `edge://`, Chrome Web Store). Para archivos locales (`file://`), activa *Permitir acceso a las URL de archivo* en los detalles de la extensión.
