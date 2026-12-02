# DIGIVARY v6 · Cómo ejecutarlo (IMPORTANTE)

Para que **los pedidos aparezcan en el panel de admin** y **las cuentas se guarden en el proyecto**, inicia el servidor incluido (necesitas Node.js 18+, sin instalar nada más):

```
node server.js        (o:  npm start)
```

Abre **http://localhost:3000**. El panel está en **http://localhost:3000/admin.html**.

Todo se guarda solo en la carpeta `data/` (se crea sola):
`usuarios.json` (contraseñas cifradas, nunca en texto), `pedidos.json`, `productos.json`, `mensajes.json`, `ventas.json`, `ajustes.json`.
El panel se actualiza cada 5 s, así que un pedido hecho desde otro navegador o celular aparece solo.
Si abres con Live Server (sin `node server.js`) funciona en *modo local*: los datos quedan solo en ese navegador.

Notas: `data/secret.key` firma las sesiones (no lo compartas). Para publicar en internet usa HTTPS y cambia la contraseña del admin.
Imágenes del catálogo: fotos reales en `img/productos/` (p01.jpg … p12.jpg); desde el panel puedes subir fotos reales o pegar una URL.

---

# DIGIVARY — Visual Studio Code

Sitio estático (HTML + CSS + JavaScript). Sin Java ni servidor de aplicaciones.

## Ejecutar
1. Abrir esta carpeta en VS Code.
2. Instalar la extensión **Live Server** y hacer clic en **Go Live** (con `index.html` abierto).
   > Usa Live Server (http://127.0.0.1): el inicio de sesión necesita un contexto seguro del navegador.

## Novedades
- **`login.html`**: iniciar sesión y crear cuenta, con animaciones y los colores de la tienda.
- **`admin.html`** (panel de control): al entrar con la cuenta de administrador se abre solo. Permite ver y editar
  productos (precio, imagen por URL o subida, descripción, stock, visibilidad), agregar/eliminar productos,
  ver pedidos y cuentas, cambiar horario y número de WhatsApp, y exportar SQL / respaldo JSON.
- **Horario de atención** (por defecto Lun–Vie 6:00–9:00 a. m., hora de Perú): fuera de horario el catálogo no se
  renueva ni se puede pedir. Dentro del horario, el stock se repone una vez al día al «stock diario» de cada producto.
- **Globo de WhatsApp** en todas las páginas → +51 916 688 847 (editable en el panel).

- **Formularios de interacción** (`contacto.html`, menú «Escríbenos»): consulta, pedido por encargo (fecha de entrega,
  cantidad, delivery/recojo) y opinión con estrellas. Validan los datos, bloquean spam y se guardan en la base de datos.
- **Mensajes** (panel): bandeja con filtros, marcado leído automático, responder por correo o WhatsApp, eliminar.
- **Reportes** (panel): ventas por periodo (hoy / 7 / 30 días / todo / rango), ticket promedio, gráfico por día,
  productos y categorías más vendidos, método de pago, estado de pedidos, inventario y valoraciones.
  Exporta **CSV** (ventas e inventario) e **imprime / guarda PDF**.

- **Flujo de pedido** (según el diagrama del profesor): al pedir se valida stock, hora y ciudad. Delivery → se agrega el
  costo de envío por zona y el admin pulsa «Enviar pedido»; Tienda → se genera un código de recojo y el admin lo valida al
  entregar. En ese momento se **actualiza el stock**, el pedido pasa a **Entregado** y se **registra la venta**.
  Si no se entrega, se marca **Cancelada** (devuelve el stock). El cliente ve el seguimiento en «Pedido confirmado».
- Se puede comprar a **cualquier hora**; fuera de horario solo se avisa y el stock no se renueva hasta abrir.
- Fotos reales de los productos desde Wikimedia Commons (requieren internet). Las ilustraciones locales quedan en `img/productos/` por si las necesitas.

## Estructura
- `index.html`, `productos.html`, `carrito.html`, `checkout.html`, `pedido-confirmado.html`, `404.html`, `login.html`, `admin.html`, `contacto.html`
- `css/estilos.css` (base) · `css/extras.css` (sesión, estado, WhatsApp) · `css/auth.css` · `css/admin.css` · `css/forms.css`
- `js/datos.js` (catálogo inicial) · `js/db.js` (base de datos en el navegador, sesión, horario) · `js/ui.js` (menú, estado, WhatsApp)
- `js/app.js`, `js/login.js`, `js/admin.js`, `js/contacto.js` y un script por página
- `bd_digivary.sql` (script MySQL; se agregó la columna `descripcion` a `productos`)

## Base de datos
Productos, pedidos, cuentas y ajustes se guardan automáticamente en el `localStorage` del navegador cada vez que
cambias algo en el panel. Para llevarlos a MySQL: panel → **Base de datos → Descargar .sql**.
Las contraseñas se guardan como hash (PBKDF2-SHA256), nunca en texto plano.

## Importante sobre seguridad
Al ser un sitio sin servidor, el login protege el panel solo a nivel de interfaz: alguien con conocimientos técnicos
puede manipular su propio navegador. Para una tienda en producción, el siguiente paso es un backend real
(Node/Express + MySQL) con sesiones y validación en el servidor.
