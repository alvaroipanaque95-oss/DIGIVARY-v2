// =====================================================================
// DIGIVARY · Servidor local (Node.js, SIN dependencias)
//   - Sirve la tienda (HTML/CSS/JS) en http://localhost:3000
//   - Guarda TODO automáticamente en la carpeta data/ del proyecto:
//       data/usuarios.json  (cuentas creadas, contraseñas cifradas con PBKDF2)
//       data/pedidos.json   (pedidos que hacen los clientes)
//       data/productos.json, data/mensajes.json, data/ventas.json, data/ajustes.json
//   - El panel de administración lee esos mismos archivos, así que un pedido
//     hecho desde cualquier navegador/dispositivo aparece en el panel.
// Uso:  node server.js      (o:  npm start)
// =====================================================================
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const PORT = Number(process.env.PORT) || 3000;
const TZ = 'America/Lima';
fs.mkdirSync(DATA, { recursive: true });

const CATEGORIAS = { 1: 'Panadería Artesanal', 2: 'Pastelería y Repostería', 3: 'Empanadas y Salados' };
const DESC_DEFECTO = 'Horneado fresco de la casa · Entrega el mismo día';
const AJUSTES_DEFECTO = {
    horario: { dias: [1, 2, 3, 4, 5], apertura: '06:00', cierre: '09:00' },
    whatsapp: '51916688847',
    zonas: [{ ciudad: 'Castilla', costo: 5 }, { ciudad: 'Piura', costo: 6 }, { ciudad: 'Veintiséis de Octubre', costo: 7 }, { ciudad: 'Catacaos', costo: 9 }],
    ultimaRenovacion: ''
};
// Administrador inicial: solo el HASH (PBKDF2-SHA256, 100 000 iteraciones), nunca la contraseña.
const ADMIN = {
    nombre: 'Administrador DIGIVARY', email: 'alvaroipanaque95@gmail.com', rol: 'admin',
    salt: '8e3f24f32384f86faa837775b7bb0a7c',
    hash: '3377f61e7bc3820db71401be126da792f5cc62f485789199dd3e74742dacbe3e'
};

// ---------- archivos JSON (escritura atómica) ----------
const NOMBRES = ['productos', 'pedidos', 'ajustes', 'mensajes', 'ventas'];
const fileOf = n => path.join(DATA, n + '.json');
function leer(n, def) {
    try { return JSON.parse(fs.readFileSync(fileOf(n), 'utf8')); } catch (e) { return def; }
}
function guardar(n, v) {
    const tmp = fileOf(n) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(v, null, 2));
    fs.renameSync(tmp, fileOf(n));
}

// ---------- arranque: semilla de productos, admin y clave de firma ----------
function normalizarProducto(p) {
    const idc = CATEGORIAS[p.idCategoria] ? Number(p.idCategoria) : 1, stock = Math.max(0, parseInt(p.stock, 10) || 0);
    return {
        idProducto: Number(p.idProducto), idCategoria: idc, nombreCategoria: CATEGORIAS[idc],
        nombre: String(p.nombre || '').trim(), descripcion: String(p.descripcion || '').trim() || DESC_DEFECTO,
        precio: Math.round((Number(p.precio) || 0) * 100) / 100, stock: stock,
        stockBase: p.stockBase == null ? stock : Math.max(0, parseInt(p.stockBase, 10) || 0),
        imagenUrl: String(p.imagenUrl || '').trim(), activo: p.activo !== false
    };
}
if (!fs.existsSync(fileOf('productos'))) {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'datos.js'), 'utf8');
    guardar('productos', vm.runInNewContext(src + ';PRODUCTOS_SEED').map(normalizarProducto));
}
{ // v6: enlaces de imagen externos que fallaban → ilustraciones locales que coinciden con el nombre
    const semilla = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'datos.js'), 'utf8') + ';PRODUCTOS_SEED');
    const ps = leer('productos', []); let cambio = false;
    ps.forEach(p => { const sm = semilla.find(x => x.idProducto === p.idProducto); if (sm && /images\.unsplash\.com|commons\.wikimedia\.org|^img\/productos\/p\d+\.svg$/.test(p.imagenUrl || '')) { if (p.imagenUrl !== sm.imagenUrl) { p.imagenUrl = sm.imagenUrl; cambio = true; } } });
    if (cambio) guardar('productos', ps);
}
for (const n of ['pedidos', 'mensajes', 'ventas']) if (!fs.existsSync(fileOf(n))) guardar(n, []);
if (!fs.existsSync(fileOf('ajustes'))) guardar('ajustes', AJUSTES_DEFECTO);
{
    const us = leer('usuarios', []);
    if (!us.some(u => u.email === ADMIN.email)) { us.unshift(Object.assign({ creado: new Date().toISOString() }, ADMIN)); guardar('usuarios', us); }
}
const SECRET_FILE = path.join(DATA, 'secret.key');
if (!fs.existsSync(SECRET_FILE)) fs.writeFileSync(SECRET_FILE, crypto.randomBytes(32).toString('hex'));
const SECRET = fs.readFileSync(SECRET_FILE, 'utf8').trim();

// ---------- sesiones (token firmado, sin estado en memoria) ----------
const b64 = s => Buffer.from(s).toString('base64url');
function firmar(payload) { const p = b64(JSON.stringify(payload)); return p + '.' + crypto.createHmac('sha256', SECRET).update(p).digest('base64url'); }
function verificar(t) {
    if (typeof t !== 'string') return null;
    const [p, s] = t.split('.'); if (!p || !s) return null;
    const ok = crypto.createHmac('sha256', SECRET).update(p).digest('base64url');
    if (s.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(ok))) return null;
    try { const d = JSON.parse(Buffer.from(p, 'base64url').toString()); return d.exp > Date.now() ? d : null; } catch (e) { return null; }
}
function sesionDe(req) {
    const h = req.headers.authorization || '';
    const d = h.startsWith('Bearer ') ? verificar(h.slice(7)) : null;
    if (!d) return null;
    const u = leer('usuarios', []).find(x => x.email === d.email); // el rol sale SIEMPRE del archivo
    return u ? { email: u.email, nombre: u.nombre, rol: u.rol } : null;
}
const hash = (pw, salt) => crypto.pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('hex');
const intentos = new Map(); // freno contra fuerza bruta (ip+correo)

// ---------- horario (mismo criterio que js/db.js) ----------
function ajustes() {
    const a = leer('ajustes', {});
    return {
        horario: Object.assign({}, AJUSTES_DEFECTO.horario, a.horario || {}),
        whatsapp: a.whatsapp || AJUSTES_DEFECTO.whatsapp,
        zonas: Array.isArray(a.zonas) ? a.zonas : AJUSTES_DEFECTO.zonas,
        ultimaRenovacion: a.ultimaRenovacion || ''
    };
}
const aMin = h => { const s = String(h).split(':'); return (parseInt(s[0], 10) || 0) * 60 + (parseInt(s[1], 10) || 0); };
function ahoraLima() {
    const o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
        .formatToParts(new Date()).forEach(p => { o[p.type] = p.value; });
    return { dia: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday], min: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10), fecha: o.year + '-' + o.month + '-' + o.day };
}
function horasDisponibles(a) {
    const out = [], ini = aMin(a.horario.apertura), fin = aMin(a.horario.cierre);
    for (let m = ini; m < fin; m += 30) out.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
    return out;
}
// El stock se repone una vez al día y SOLO dentro del horario de atención.
function renovarStock() {
    const a = ajustes(), n = ahoraLima();
    const abierto = a.horario.dias.includes(n.dia) && n.min >= aMin(a.horario.apertura) && n.min < aMin(a.horario.cierre);
    if (!abierto || a.ultimaRenovacion === n.fecha) return;
    const ps = leer('productos', []); ps.forEach(p => { p.stock = p.stockBase; }); guardar('productos', ps);
    const raw = leer('ajustes', {}); raw.ultimaRenovacion = n.fecha; guardar('ajustes', Object.assign({}, AJUSTES_DEFECTO, raw));
}

const estadoDe = o => o.estado === 'Cancelado' ? 'Cancelada' : (!o.estado || o.estado === 'Preparando') ? 'Pendiente' : o.estado;
function disponible(p, pedidos) {
    let comp = 0;
    pedidos.forEach(o => { if (o.stockDescontado === false && estadoDe(o) === 'Pendiente') (o.detalles || []).forEach(d => { if (d.idProducto === p.idProducto) comp += Number(d.cantidad) || 0; }); });
    return Math.max(0, p.stock - comp);
}
const vistaPublicaPedidos = l => l.map(o => ({
    idPedido: o.idPedido, estado: o.estado, stockDescontado: o.stockDescontado, tipoEntrega: o.tipoEntrega, fecha: o.fecha,
    historial: o.historial, detalles: (o.detalles || []).map(d => ({ idProducto: d.idProducto, cantidad: d.cantidad }))
}));

// ---------- utilidades HTTP ----------
function json(res, code, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
}
function cuerpo(req, limite) {
    return new Promise((ok, fail) => {
        const parts = []; let n = 0;
        req.on('data', c => { n += c.length; if (n > limite) { fail(new Error('Cuerpo demasiado grande')); req.destroy(); } else parts.push(c); });
        req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch (e) { fail(new Error('JSON no válido')); } });
        req.on('error', fail);
    });
}
const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- API ----------
async function api(req, res, url) {
    const ses = sesionDe(req), admin = ses && ses.rol === 'admin', ruta = url.pathname;

    if (req.method === 'GET' && ruta === '/api/state') {
        renovarStock();
        const base = { servidor: true, productos: leer('productos', []), ajustes: ajustes() };
        if (admin) return json(res, 200, Object.assign(base, {
            rol: 'admin', pedidos: leer('pedidos', []), mensajes: leer('mensajes', []), ventas: leer('ventas', []),
            usuarios: leer('usuarios', []).map(u => ({ nombre: u.nombre, email: u.email, rol: u.rol, creado: u.creado }))
        }));
        return json(res, 200, Object.assign(base, { pedidos: vistaPublicaPedidos(leer('pedidos', [])), mensajes: [], ventas: [], usuarios: [] }));
    }

    if (req.method === 'PUT' && ruta.startsWith('/api/state/')) {
        if (!admin) return json(res, 403, { ok: false, error: 'Solo el administrador puede guardar.' });
        const n = ruta.slice(11);
        if (!NOMBRES.includes(n)) return json(res, 404, { ok: false, error: 'Dato desconocido.' });
        const v = await cuerpo(req, 15 * 1024 * 1024);
        if (n === 'ajustes' ? (typeof v !== 'object' || Array.isArray(v) || v === null) : !Array.isArray(v)) return json(res, 400, { ok: false, error: 'Formato no válido.' });
        guardar(n, v);
        return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && ruta === '/api/registrar') {
        const b = await cuerpo(req, 20000);
        const nombre = str(b.nombre, 80), email = str(b.email, 120).toLowerCase(), pw = String(b.password || '');
        if (nombre.length < 2) return json(res, 400, { ok: false, error: 'Escribe tu nombre.' });
        if (!EMAIL.test(email)) return json(res, 400, { ok: false, error: 'Correo no válido.' });
        if (pw.length < 8 || pw.length > 200) return json(res, 400, { ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' });
        const us = leer('usuarios', []);
        if (us.some(u => u.email === email)) return json(res, 409, { ok: false, error: 'Ya existe una cuenta con ese correo.' });
        const salt = crypto.randomBytes(16).toString('hex');
        us.push({ nombre, email, salt, hash: hash(pw, salt), rol: 'cliente', creado: new Date().toISOString() });
        guardar('usuarios', us); // ← la cuenta queda guardada en data/usuarios.json
        const u = { email, nombre, rol: 'cliente' };
        return json(res, 200, { ok: true, usuario: u, token: firmar({ email, exp: Date.now() + 12 * 3600e3 }) });
    }

    if (req.method === 'POST' && ruta === '/api/login') {
        const b = await cuerpo(req, 20000), email = str(b.email, 120).toLowerCase();
        const clave = (req.socket.remoteAddress || '') + '|' + email, reg = intentos.get(clave) || { n: 0, hasta: 0 };
        if (reg.hasta > Date.now()) return json(res, 429, { ok: false, error: 'Demasiados intentos. Espera ' + Math.ceil((reg.hasta - Date.now()) / 1000) + ' s e inténtalo otra vez.' });
        const u = leer('usuarios', []).find(x => x.email === email);
        let ok = false;
        if (u) { const a = Buffer.from(hash(String(b.password || ''), u.salt)), c = Buffer.from(u.hash); ok = a.length === c.length && crypto.timingSafeEqual(a, c); }
        if (!ok) { reg.n++; if (reg.n >= 5) { reg.hasta = Date.now() + 30000; reg.n = 0; } intentos.set(clave, reg); return json(res, 401, { ok: false, error: 'Correo o contraseña incorrectos.' }); }
        intentos.delete(clave);
        return json(res, 200, { ok: true, usuario: { email: u.email, nombre: u.nombre, rol: u.rol }, token: firmar({ email: u.email, exp: Date.now() + 12 * 3600e3 }) });
    }

    if (req.method === 'GET' && ruta === '/api/me') return ses ? json(res, 200, { ok: true, usuario: ses }) : json(res, 401, { ok: false });

    if (req.method === 'POST' && ruta === '/api/mensajes') {
        const b = await cuerpo(req, 50000);
        const l = leer('mensajes', []);
        const m = {
            idMensaje: l.length ? Math.max.apply(null, l.map(x => x.idMensaje)) + 1 : 1,
            tipo: ['consulta', 'encargo', 'opinion'].includes(b.tipo) ? b.tipo : 'consulta',
            nombre: str(b.nombre, 120), email: str(b.email, 120), telefono: str(b.telefono, 20), asunto: str(b.asunto, 120), mensaje: str(b.mensaje, 1500),
            valoracion: Math.min(5, Math.max(0, parseInt(b.valoracion, 10) || 0)),
            detalle: b.detalle && typeof b.detalle === 'object' ? { cantidad: Number(b.detalle.cantidad) || 0, fechaEntrega: str(b.detalle.fechaEntrega, 12), entrega: str(b.detalle.entrega, 30) } : {},
            cuenta: ses ? ses.email : null, leido: false, fecha: new Date().toISOString()
        };
        if (m.nombre.length < 2 || !m.mensaje) return json(res, 400, { ok: false, error: 'Faltan datos.' });
        l.push(m); guardar('mensajes', l);
        return json(res, 200, { ok: true, mensaje: m });
    }

    if (req.method === 'POST' && ruta === '/api/pedidos') {
        const b = await cuerpo(req, 100000);
        const a = ajustes(), prods = leer('productos', []), peds = leer('pedidos', []);
        const nombre = str(b.nombreCliente, 120), email = str(b.email, 120), tel = str(b.telefono, 20);
        const fallo = (error, extra) => json(res, 400, Object.assign({ ok: false, error }, extra));
        if (nombre.length < 3 || !EMAIL.test(email) || !/^[0-9+\s()-]{6,20}$/.test(tel)) return fallo('Revisa tu nombre, correo y teléfono.');
        const tienda = b.tipoEntrega === 'Tienda';
        // 1) ¿hay stock?
        const cant = new Map();
        (Array.isArray(b.items) ? b.items : []).slice(0, 60).forEach(i => { const id = Number(i.idProducto), c = parseInt(i.cantidad, 10); if (id && c > 0 && c < 1000) cant.set(id, (cant.get(id) || 0) + c); });
        if (!cant.size) return fallo('Tu carrito está vacío.');
        const detalles = [];
        for (const [id, c] of cant) {
            const p = prods.find(x => x.idProducto === id && x.activo !== false);
            if (!p) return fallo('Un producto del carrito ya no existe.', { stock: true });
            if (disponible(p, peds) < c) return fallo('«' + p.nombre + '» ya no tiene stock suficiente (quedan ' + disponible(p, peds) + ').', { stock: true });
            detalles.push({ idProducto: p.idProducto, nombreProducto: p.nombre, precioUnitario: p.precio, cantidad: c, subtotal: Math.round(p.precio * c * 100) / 100 });
        }
        // 2) ¿hora válida?
        const hora = str(b.hora, 20);
        if (hora !== 'Lo antes posible' && !horasDisponibles(a).includes(hora)) return fallo('Elige una hora dentro del horario de atención.');
        // 3) ¿ciudad con cobertura? → costo de envío
        let costo = 0, ciudad = '', dir = 'Recojo en tienda';
        if (!tienda) {
            const z = a.zonas.find(x => x.ciudad === b.ciudad);
            if (!z) return fallo('No llegamos a esa ciudad. Elige una zona de delivery o recoge en tienda.');
            dir = str(b.direccion, 200); if (dir.length < 8) return fallo('Escribe una dirección de entrega más completa.');
            costo = Number(z.costo) || 0; ciudad = z.ciudad;
        }
        const sub = Math.round(detalles.reduce((s, d) => s + d.subtotal, 0) * 100) / 100, ahora = new Date().toISOString();
        const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        const o = {
            idPedido: peds.length ? Math.max.apply(null, peds.map(x => x.idPedido)) + 1 : 1,
            fecha: ahora, nombreCliente: nombre, email, telefono: tel, tipoEntrega: tienda ? 'Tienda' : 'Delivery', ciudad, direccion: dir,
            horaEntrega: hora, metodoPago: str(b.metodoPago, 40), subtotal: sub, costoEnvio: costo, total: Math.round((sub + costo) * 100) / 100,
            codigoRecojo: tienda ? 'DG-' + Array.from(crypto.randomBytes(4)).map(x => A[x % A.length]).join('') : null,
            estado: 'Pendiente', stockDescontado: false, cuenta: ses ? ses.email : null,
            historial: [{ estado: 'Pendiente', fecha: ahora }], detalles
        };
        peds.push(o); guardar('pedidos', peds); // ← el pedido queda en data/pedidos.json y aparece en el panel
        return json(res, 200, { ok: true, pedido: o });
    }
    return json(res, 404, { ok: false, error: 'No encontrado.' });
}

// ---------- archivos estáticos ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.sql': 'text/plain; charset=utf-8' };
const PRIVADOS = ['/data', '/server.js', '/package.json', '/node_modules'];
function estatico(req, res, url) {
    let p; try { p = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end(); }
    if (p.endsWith('/')) p += 'index.html';
    const abs = path.normalize(path.join(ROOT, p));
    const rel = '/' + path.relative(ROOT, abs).split(path.sep).join('/');
    if (!abs.startsWith(ROOT + path.sep) || rel.split('/').some(s => s.startsWith('.') && s.length > 1) || PRIVADOS.some(x => rel === x || rel.startsWith(x + '/'))) { res.writeHead(404); return res.end('No encontrado'); }
    fs.readFile(abs, (err, buf) => {
        if (err) { fs.readFile(path.join(ROOT, '404.html'), (e2, b2) => { res.writeHead(404, { 'Content-Type': MIME['.html'] }); res.end(b2 || 'No encontrado'); }); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
        res.end(buf);
    });
}

http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
        if (url.pathname.startsWith('/api/')) await api(req, res, url);
        else if (req.method === 'GET' || req.method === 'HEAD') estatico(req, res, url);
        else { res.writeHead(405); res.end(); }
    } catch (e) {
        if (!res.headersSent) json(res, 500, { ok: false, error: e.message || 'Error del servidor' });
    }
}).listen(PORT, () => {
    console.log('\n  DIGIVARY listo →  http://localhost:' + PORT);
    console.log('  Panel admin   →  http://localhost:' + PORT + '/admin.html');
    console.log('  Datos guardados en: ' + DATA + '\n');
});
