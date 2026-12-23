# 🎁 Lista de Regalos de la Familia

Página web para que cada familiar agregue los regalos que le gustaría recibir.
Funciona en cualquier celular, tablet o computador.

- Cada persona escribe **su nombre** y el regalo.
- Si es **ropa o calzado**, la página pide la **talla**.
- Se puede agregar color, link del producto y notas.
- Los demás pueden tocar **"Yo lo regalo"** para que nadie compre lo mismo.
  La persona dueña de la lista **no ve** quién le regala qué (¡es sorpresa!).
- La página guarda tu nombre en el celular, así solo tú ves el botón para eliminar tus regalos.

## Estructura

```
index.html      → la página
styles.css      → diseño (responsive)
app.js          → lógica de la página
api/gifts.js    → API (función serverless de Vercel)
package.json    → dependencia @upstash/redis
```

## Cómo publicarla (GitHub + Vercel)

### 1. Subir a GitHub
1. Crea un repositorio nuevo en https://github.com/new (por ejemplo `lista-regalos`).
2. En esta carpeta ejecuta:
   ```bash
   git init
   git add .
   git commit -m "Lista de regalos familiar"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/lista-regalos.git
   git push -u origin main
   ```

### 2. Importar en Vercel
1. Entra a https://vercel.com e inicia sesión con tu cuenta de GitHub.
2. **Add New… → Project** → elige el repositorio `lista-regalos` → **Deploy**.
   (No necesitas cambiar ninguna configuración.)

### 3. Conectar la base de datos (gratis)
Los regalos se guardan en Upstash Redis, que se conecta desde Vercel:
1. En tu proyecto de Vercel ve a la pestaña **Storage**.
2. **Create Database → Upstash for Redis** (plan gratuito) → **Create**.
3. Conéctala a tu proyecto (marca los entornos Production y Preview).
   Vercel crea solo las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
4. Ve a **Deployments** → en el último despliegue: **⋯ → Redeploy**.

¡Listo! Comparte el link `https://lista-regalos.vercel.app` (o el que te dé Vercel)
por WhatsApp con tu familia.

Cada vez que hagas `git push`, Vercel actualiza la página automáticamente.

## Probar en tu computador (opcional)
```bash
npm i -g vercel
vercel link
vercel env pull .env.local
vercel dev
```
Y abre http://localhost:3000
