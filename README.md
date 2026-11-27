# Orilla · Reservas cerca del mar

Sitio web estático servido por un backend Node.js. El catálogo de lugares se lee desde `data/places.json`; el chatbot usa la API de OpenAI desde el servidor para que la clave privada no se envíe al navegador.

## Ejecutar localmente

Necesitas Node.js 20 o posterior. En una terminal, desde la carpeta del proyecto:

```sh
npm install
```

Para activar respuestas reales del chatbot, copia `.env.example` como `.env` y coloca `OPENAI_API_KEY` en ese archivo. La persona adulta responsable debe crear y administrar la cuenta, la clave y cualquier gasto de API. Nunca subas `.env` ni compartas la clave. El archivo `.gitignore` excluye `.env`.

Inicia el sitio:

```sh
npm start
```

Abre `http://localhost:3000`. Sin clave, el sitio y sus preguntas frecuentes se muestran, pero el servidor devuelve un aviso al enviar una pregunta al modelo.

## Publicar con GitHub y Render

GitHub Pages solo publica archivos estáticos y no puede ejecutar este backend ni guardar la clave privada. Sube el proyecto a un repositorio GitHub y crea en Render un **Web Service** conectado a ese repositorio. También puedes usar **New + → Blueprint** para detectar `render.yaml`.

Render usará `npm ci` y `npm start`. Durante la configuración, agrega `OPENAI_API_KEY` como variable privada del servicio en Render; no la escribas en `index.html`, `render.yaml` ni en GitHub. El modelo predeterminado está en `OPENAI_MODEL`. Cuando el despliegue termine, Render proporciona el enlace público del sitio. El plan gratuito de Render puede tardar unos segundos en despertar tras un periodo sin actividad.

La API puede generar cargos según el uso y el modelo. La cuenta y el presupuesto debe administrarlos una persona adulta. Consulta los precios oficiales antes de activarla: <https://developers.openai.com/api/docs/pricing>.

## Alcance y datos

- El chatbot responde usando la ficha del lugar seleccionado; no está conectado a los proveedores.
- No envía reservas ni confirma disponibilidad.
- Los datos de hoteles y restaurante son los entregados para este proyecto y aún requieren verificación con cada proveedor. Esto es especialmente importante para precios, políticas, servicios y distancias.
- Se limita el tamaño y la frecuencia de solicitudes, se revisan entradas y respuestas con moderación y no se guarda el historial en el servidor. El navegador solo mantiene unas pocas interacciones en memoria durante la sesión.
- No escribas datos personales, de contacto ni de pago en el chat.

## Archivos principales

- `index.html`: interfaz adaptable y cliente del chat.
- `server.mjs`: servidor, catálogo y conexión protegida con OpenAI.
- `data/places.json`: fichas y preguntas frecuentes.
- `render.yaml`: configuración para desplegar en Render.
