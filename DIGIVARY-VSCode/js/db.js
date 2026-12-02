// =====================================================================
// DIGIVARY · Capa de datos ("base de datos" del navegador)
// DOS MODOS:
//  · Servidor (node server.js): todo se guarda en la carpeta data/ del proyecto
//    (usuarios.json, pedidos.json, ...). Pedidos y cuentas llegan al panel de admin.
//  · Local (Live Server / abrir el HTML): se guarda en localStorage de ese navegador.
// Todo cambio hecho desde el panel de control se guarda aquí al instante
// y la tienda lo muestra sin tocar código. Desde el panel puedes exportar
// un script SQL (compatible con bd_digivary.sql) cuando quieras.
// Depende de js/datos.js (PRODUCTOS_SEED).
// =====================================================================
(function () {
    'use strict';

    const K = {
        productos: 'digivary_db_productos',
        pedidos:   'digivary_pedidos',
        usuarios:  'digivary_db_usuarios',
        ajustes:   'digivary_db_ajustes',
        mensajes:  'digivary_db_mensajes',
        ventas:    'digivary_db_ventas',
        sesion:    'digivary_sesion'
    };
    const TZ = 'America/Lima';
    const CATEGORIAS = [
        { idCategoria: 1, nombre: 'Panadería Artesanal',     descripcion: 'Panes de fermentación lenta y masa madre' },
        { idCategoria: 2, nombre: 'Pastelería y Repostería', descripcion: 'Tortas, croissants, galletas y postres' },
        { idCategoria: 3, nombre: 'Empanadas y Salados',     descripcion: 'Empanadas, salados y combinados del día' }
    ];
    const DESC_DEFECTO = 'Horneado fresco de la casa · Entrega el mismo día';

    // Administrador inicial. Solo se guarda el HASH (PBKDF2-SHA256), nunca la contraseña.
    const ADMIN_SEMILLA = {
        nombre: 'Administrador DIGIVARY',
        email: 'alvaroipanaque95@gmail.com',
        salt: '8e3f24f32384f86faa837775b7bb0a7c',
        hash: '3377f61e7bc3820db71401be126da792f5cc62f485789199dd3e74742dacbe3e',
        rol: 'admin'
    };

    const AJUSTES_DEFECTO = {
        horario: { dias: [1, 2, 3, 4, 5], apertura: '06:00', cierre: '09:00' },
        whatsapp: '51916688847',
        zonas: [
            { ciudad: 'Castilla', costo: 5 }, { ciudad: 'Piura', costo: 6 },
            { ciudad: 'Veintiséis de Octubre', costo: 7 }, { ciudad: 'Catacaos', costo: 9 }
        ],
        ultimaRenovacion: ''
    };

    // ---------- almacenamiento seguro ----------
    const clonar = o => JSON.parse(JSON.stringify(o));

    // ---------- modo servidor ----------
    const MAP = {}; MAP[K.productos] = 'productos'; MAP[K.pedidos] = 'pedidos'; MAP[K.ajustes] = 'ajustes'; MAP[K.mensajes] = 'mensajes'; MAP[K.ventas] = 'ventas';
    const TOKEN_K = 'digivary_token', MIS_K = 'digivary_mis_pedidos';
    let srv = null; // copia en memoria del estado del servidor (null = modo local)
    function token() { try { return localStorage.getItem(TOKEN_K) || ''; } catch (e) { return ''; } }
    function xhr(metodo, url, cuerpo) { // petición síncrona (la tienda lee datos de forma síncrona)
        try {
            const x = new XMLHttpRequest(); x.open(metodo, url, false);
            x.setRequestHeader('Content-Type', 'application/json');
            const t = token(); if (t) x.setRequestHeader('Authorization', 'Bearer ' + t);
            x.send(cuerpo == null ? null : JSON.stringify(cuerpo));
            let j = null; try { j = JSON.parse(x.responseText); } catch (e) {}
            return { status: x.status, json: j };
        } catch (e) { return { status: 0, json: null }; }
    }
    function aplicar(j) {
        srv = { admin: j.rol === 'admin', productos: j.productos || [], pedidos: j.pedidos || [], ajustes: j.ajustes || {}, mensajes: j.mensajes || [], ventas: j.ventas || [], usuarios: j.usuarios || [] };
    }
    function hidratar() {
        const r = xhr('GET', 'api/state');
        if (r.status === 200 && r.json && r.json.servidor) { aplicar(r.json); return true; }
        return false;
    }
    function refrescar() { // asíncrono: devuelve true si algo cambió (lo usa el panel de admin)
        if (!srv || !window.fetch) return Promise.resolve(false);
        const h = {}, t = token(); if (t) h.Authorization = 'Bearer ' + t;
        return fetch('api/state', { headers: h, cache: 'no-store' }).then(r => r.json()).then(j => {
            if (!j || !j.servidor) return false;
            const antes = JSON.stringify(srv); aplicar(j); return JSON.stringify(srv) !== antes;
        }).catch(() => false);
    }
    function leerLocal(k, def) {
        try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; }
    }
    function guardarLocal(k, v) {
        try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    }
    function leer(k, def) {
        if (srv && MAP[k]) { const v = srv[MAP[k]]; return v == null ? def : clonar(v); }
        return leerLocal(k, def);
    }
    function guardar(k, v) {
        if (srv && MAP[k]) {
            srv[MAP[k]] = clonar(v);
            if (!srv.admin) return true; // un cliente no puede escribir datos del negocio
            return xhr('PUT', 'api/state/' + MAP[k], v).status === 200;
        }
        return guardarLocal(k, v);
    }
    hidratar();
    if (srv && token() && xhr('GET', 'api/me').status !== 200) { // sesión caducada o falsa
        try { localStorage.removeItem(TOKEN_K); localStorage.removeItem(K.sesion); } catch (e) {}
        hidratar();
    }

    // ---------- productos ----------
    function normalizarProducto(p) {
        const cat = CATEGORIAS.find(c => c.idCategoria === Number(p.idCategoria)) || CATEGORIAS[0];
        const stock = Math.max(0, parseInt(p.stock, 10) || 0);
        return {
            idProducto: Number(p.idProducto),
            idCategoria: cat.idCategoria,
            nombreCategoria: cat.nombre,
            nombre: String(p.nombre || '').trim(),
            descripcion: String(p.descripcion || '').trim() || DESC_DEFECTO,
            precio: Math.round((Number(p.precio) || 0) * 100) / 100,
            stock: stock,
            stockBase: p.stockBase == null ? stock : Math.max(0, parseInt(p.stockBase, 10) || 0),
            imagenUrl: String(p.imagenUrl || '').trim(),
            activo: p.activo !== false
        };
    }
    function productosSemilla() { return PRODUCTOS_SEED.map(normalizarProducto); }

    function productos() {
        let l = leer(K.productos, null);
        if (!Array.isArray(l)) { l = productosSemilla(); guardar(K.productos, l); }
        // v6: las imágenes de enlaces externos que fallaban se reemplazan por las ilustraciones locales que coinciden con cada nombre
        let cambio = false;
        const semilla = productosSemilla();
        l.forEach(function (p) {
            const sm = semilla.find(x => x.idProducto === p.idProducto);
            if (sm && typeof p.imagenUrl === 'string' && /images\.unsplash\.com|commons\.wikimedia\.org|^img\/productos\/p\d+\.svg$/.test(p.imagenUrl)) { p.imagenUrl = sm.imagenUrl; cambio = true; }
        });
        if (cambio) guardar(K.productos, l);
        return l.map(normalizarProducto);
    }
    function guardarProductos(l) { return guardar(K.productos, l.map(normalizarProducto)); }
    function productoGuardar(datos) {
        const l = productos();
        const p = normalizarProducto(datos);
        if (datos.idProducto) {
            const i = l.findIndex(x => x.idProducto === Number(datos.idProducto));
            if (i >= 0) l[i] = p; else l.push(p);
        } else {
            p.idProducto = l.length ? Math.max.apply(null, l.map(x => x.idProducto)) + 1 : 1;
            l.push(p);
        }
        return guardarProductos(l) ? p : null;
    }
    function productoEliminar(id) {
        return guardarProductos(productos().filter(p => p.idProducto !== Number(id)));
    }

    // ---------- pedidos ----------
    function pedidos() { return leer(K.pedidos, []); }
    function guardarPedidos(l) { return guardar(K.pedidos, l); }
    function estadoDe(o) { return o.estado === 'Cancelado' ? 'Cancelada' : (!o.estado || o.estado === 'Preparando') ? 'Pendiente' : o.estado; }
    function ventas() { const l = leer(K.ventas, []); return Array.isArray(l) ? l : []; }

    // Stock libre = stock físico − lo ya comprometido en pedidos pendientes (aún no despachados).
    // El stock físico solo baja cuando el pedido se ENVÍA (delivery) o se RECOGE (tienda).
    function disponible(idProducto) {
        const p = productos().find(x => x.idProducto === Number(idProducto));
        if (!p) return 0;
        let comp = 0;
        pedidos().forEach(o => {
            if (o.stockDescontado === false && estadoDe(o) === 'Pendiente')
                (o.detalles || []).forEach(d => { if (d.idProducto === p.idProducto) comp += Number(d.cantidad) || 0; });
        });
        return Math.max(0, p.stock - comp);
    }

    function zonas() { return ajustes().zonas.filter(z => z && z.ciudad); }
    function horasDisponibles() { // franjas de 30 min dentro del horario de atención
        const h = ajustes().horario, out = [], ini = aMin(h.apertura), fin = aMin(h.cierre);
        for (let m = ini; m < fin; m += 30) out.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
        return out;
    }
    function codigoRecojo() {
        const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = new Uint8Array(4);
        crypto.getRandomValues(r);
        return 'DG-' + Array.from(r).map(x => A[x % A.length]).join('');
    }

    // Paso "Pedido": valida stock, hora y ciudad; agrega costo de envío o genera código de recojo.
    function pedidoCrear(d) { // d: {cliente..., tipoEntrega, ciudad, direccion, hora, items:[{producto,cantidad,subtotal}]}
        const tienda = d.tipoEntrega === 'Tienda';
        if (srv) { // el servidor valida (stock, hora, ciudad) y guarda el pedido en data/pedidos.json
            const r = xhr('POST', 'api/pedidos', {
                nombreCliente: d.nombreCliente, email: d.email, telefono: d.telefono, tipoEntrega: d.tipoEntrega, ciudad: d.ciudad,
                direccion: d.direccion, hora: d.hora, metodoPago: d.metodoPago,
                items: d.items.map(i => ({ idProducto: i.producto.idProducto, cantidad: i.cantidad }))
            });
            if (r.json && r.json.ok) {
                const mis = leerLocal(MIS_K, []); mis.push(r.json.pedido); guardarLocal(MIS_K, mis.slice(-30));
                hidratar();
                return { ok: true, pedido: r.json.pedido };
            }
            return { ok: false, error: (r.json && r.json.error) || 'No se pudo conectar con el servidor.', stock: !!(r.json && r.json.stock) };
        }
        for (let i = 0; i < d.items.length; i++) {
            const it = d.items[i];
            if (disponible(it.producto.idProducto) < it.cantidad)
                return { ok: false, error: '«' + it.producto.nombre + '» ya no tiene stock suficiente (quedan ' + disponible(it.producto.idProducto) + ').', stock: true };
        }
        const horas = horasDisponibles();
        if (d.hora !== 'Lo antes posible' && horas.indexOf(d.hora) < 0)
            return { ok: false, error: 'Elige una hora dentro del horario de atención (' + textoHorario() + ').' };
        let costo = 0, ciudad = '';
        if (!tienda) {
            const z = zonas().find(x => x.ciudad === d.ciudad);
            if (!z) return { ok: false, error: 'No llegamos a esa ciudad. Elige una zona de delivery o recoge en tienda.' };
            costo = Number(z.costo) || 0; ciudad = z.ciudad;
        }
        const sub = d.items.reduce((s, i) => s + i.subtotal, 0);
        const l = pedidos(), ahora = new Date().toISOString();
        const p = {
            idPedido: l.length ? Math.max.apply(null, l.map(x => x.idPedido)) + 1 : 1,
            fecha: ahora, nombreCliente: d.nombreCliente, email: d.email, telefono: d.telefono,
            tipoEntrega: tienda ? 'Tienda' : 'Delivery', ciudad: ciudad,
            direccion: tienda ? 'Recojo en tienda' : d.direccion,
            horaEntrega: d.hora, metodoPago: d.metodoPago,
            subtotal: Math.round(sub * 100) / 100, costoEnvio: costo, total: Math.round((sub + costo) * 100) / 100,
            codigoRecojo: tienda ? codigoRecojo() : null,
            estado: 'Pendiente', stockDescontado: false, cuenta: d.cuenta || null,
            historial: [{ estado: 'Pendiente', fecha: ahora }],
            detalles: d.items.map(i => ({ idProducto: i.producto.idProducto, nombreProducto: i.producto.nombre, precioUnitario: i.producto.precio, cantidad: i.cantidad, subtotal: i.subtotal }))
        };
        l.push(p);
        return guardar(K.pedidos, l) ? { ok: true, pedido: p } : { ok: false, error: 'No se pudo guardar el pedido (almacenamiento lleno).' };
    }

    // Acciones del flujo: enviar | entregar (tienda: pide código) | cancelar
    function pedidoAccion(id, accion, codigo) {
        if (srv) { if (!srv.admin) return { ok: false, error: 'Solo el administrador puede hacer esto.' }; hidratar(); }
        const l = pedidos(), o = l.find(x => x.idPedido === Number(id));
        if (!o) return { ok: false, error: 'Pedido no encontrado.' };
        const est = estadoDe(o), tienda = o.tipoEntrega === 'Tienda', ahora = new Date().toISOString();
        const ps = productos();
        const marca = e => { o.estado = e; (o.historial = o.historial || []).push({ estado: e, fecha: ahora }); };
        function descontar() { // "Actualiza stock"
            if (o.stockDescontado !== false) return null; // ya descontado (o pedido antiguo)
            for (const d of (o.detalles || [])) {
                const p = ps.find(x => x.idProducto === d.idProducto);
                if (p && p.stock < d.cantidad) return 'No hay stock suficiente de «' + p.nombre + '» (hay ' + p.stock + ', pedido ' + d.cantidad + '). Actualiza el stock primero.';
            }
            (o.detalles || []).forEach(d => { const p = ps.find(x => x.idProducto === d.idProducto); if (p) p.stock -= d.cantidad; });
            o.stockDescontado = true; return null;
        }
        if (accion === 'enviar') {
            if (tienda || est !== 'Pendiente') return { ok: false, error: 'Solo los pedidos delivery pendientes se pueden enviar.' };
            const e = descontar(); if (e) return { ok: false, error: e };
            marca('Enviado');
        } else if (accion === 'entregar') {
            if (tienda) {
                if (est !== 'Pendiente') return { ok: false, error: 'Este pedido ya no está pendiente.' };
                if (String(codigo || '').trim().toUpperCase() !== o.codigoRecojo) return { ok: false, error: 'El código de recojo no coincide.' };
                const e = descontar(); if (e) return { ok: false, error: e };
            } else if (est !== 'Enviado') return { ok: false, error: 'Primero envía el pedido.' };
            marca('Entregado'); o.fechaVenta = ahora;
            const v = ventas(); // "Registras venta"
            v.push({ idVenta: v.length ? Math.max.apply(null, v.map(x => x.idVenta)) + 1 : 1, idPedido: o.idPedido, fecha: ahora, total: o.total, metodoPago: o.metodoPago, tipoEntrega: o.tipoEntrega || 'Delivery' });
            guardar(K.ventas, v);
        } else if (accion === 'cancelar') { // ¿entregó? no → CANCELADA
            if (est === 'Entregado' || est === 'Cancelada') return { ok: false, error: 'Este pedido ya está cerrado.' };
            if (o.stockDescontado === true || (o.stockDescontado === undefined && est !== 'Cancelada')) {
                (o.detalles || []).forEach(d => { const p = ps.find(x => x.idProducto === d.idProducto); if (p) p.stock += d.cantidad; });
                o.stockDescontado = false;
            }
            marca('Cancelada');
        } else return { ok: false, error: 'Acción no válida.' };
        if (!guardarProductos(ps) || !guardar(K.pedidos, l)) return { ok: false, error: 'No se pudo guardar (almacenamiento lleno).' };
        return { ok: true, pedido: o };
    }

    // ---------- mensajes (formularios de la tienda) ----------
    // tipo: 'consulta' | 'encargo' | 'opinion'
    function mensajes() { const l = leer(K.mensajes, []); return Array.isArray(l) ? l : []; }
    function guardarMensajes(l) { return guardar(K.mensajes, l); }
    function mensajeAgregar(m) {
        if (srv) { const r = xhr('POST', 'api/mensajes', m); return r.json && r.json.ok ? r.json.mensaje : null; }
        const l = mensajes();
        const campo = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
        const nuevo = {
            idMensaje: l.length ? Math.max.apply(null, l.map(x => x.idMensaje)) + 1 : 1,
            tipo: ['consulta', 'encargo', 'opinion'].indexOf(m.tipo) >= 0 ? m.tipo : 'consulta',
            nombre: campo(m.nombre, 120), email: campo(m.email, 120), telefono: campo(m.telefono, 20),
            asunto: campo(m.asunto, 120), mensaje: campo(m.mensaje, 1500),
            valoracion: Math.min(5, Math.max(0, parseInt(m.valoracion, 10) || 0)),
            detalle: m.detalle && typeof m.detalle === 'object' ? m.detalle : {},
            cuenta: m.cuenta || null, leido: false, fecha: new Date().toISOString()
        };
        l.push(nuevo);
        return guardarMensajes(l) ? nuevo : null;
    }

    // ---------- ajustes y horario ----------
    function ajustes() {
        const a = leer(K.ajustes, {});
        return {
            horario: Object.assign({}, AJUSTES_DEFECTO.horario, a.horario || {}),
            whatsapp: a.whatsapp || AJUSTES_DEFECTO.whatsapp,
            zonas: Array.isArray(a.zonas) ? a.zonas : clonar(AJUSTES_DEFECTO.zonas),
            ultimaRenovacion: a.ultimaRenovacion || ''
        };
    }
    function guardarAjustes(a) { return guardar(K.ajustes, a); }

    const NOMBRES_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const DIA_IDX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

    function ahoraLima() {
        const f = new Intl.DateTimeFormat('en-US', {
            timeZone: TZ, hourCycle: 'h23', weekday: 'short',
            year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
        });
        const o = {};
        f.formatToParts(new Date()).forEach(p => { o[p.type] = p.value; });
        return {
            dia: DIA_IDX[o.weekday],
            minutos: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10),
            fecha: o.year + '-' + o.month + '-' + o.day
        };
    }
    function aMin(hhmm) { const s = String(hhmm).split(':'); return (parseInt(s[0], 10) || 0) * 60 + (parseInt(s[1], 10) || 0); }
    function fmtHora(hhmm) {
        const m = aMin(hhmm), h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
        return ((h % 12) || 12) + ':' + mm + ' ' + (h < 12 ? 'a. m.' : 'p. m.');
    }
    function textoDias(dias) {
        const d = dias.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
        if (!d.length) return 'Cerrado';
        const orden = d.map(x => (x + 6) % 7); // lunes=0
        const seguidos = orden.every((v, i) => i === 0 || v === orden[i - 1] + 1);
        if (d.length === 1) return NOMBRES_DIA[d[0]];
        if (seguidos) return NOMBRES_DIA[d[0]] + ' a ' + NOMBRES_DIA[d[d.length - 1]].toLowerCase();
        return d.map(x => NOMBRES_DIA[x].slice(0, 3)).join(', ');
    }
    function textoHorario() {
        const h = ajustes().horario;
        return textoDias(h.dias) + ': ' + fmtHora(h.apertura) + ' – ' + fmtHora(h.cierre);
    }
    function estadoTienda() {
        const h = ajustes().horario, n = ahoraLima();
        const ap = aMin(h.apertura), ci = aMin(h.cierre);
        const hoyLaboral = h.dias.indexOf(n.dia) >= 0;
        const abierto = hoyLaboral && n.minutos >= ap && n.minutos < ci;
        let proxima = '';
        if (!abierto) {
            for (let i = 0; i < 8; i++) {
                const d = (n.dia + i) % 7;
                if (h.dias.indexOf(d) < 0) continue;
                if (i === 0 && n.minutos >= ap) continue; // hoy ya pasó la apertura
                proxima = (i === 0 ? 'hoy' : i === 1 ? 'mañana' : 'el ' + NOMBRES_DIA[d].toLowerCase()) + ' a las ' + fmtHora(h.apertura);
                break;
            }
        }
        return { abierto: abierto, proxima: proxima, cierra: fmtHora(h.cierre), abre: fmtHora(h.apertura), fecha: n.fecha };
    }
    // El stock se renueva (vuelve al "stock diario") SOLO durante el horario de atención,
    // una vez por día. Fuera de horario el catálogo queda congelado y no se renueva.
    function renovarStockDiario() {
        if (srv) return false; // lo hace el servidor (solo en horario de atención)
        const e = estadoTienda();
        if (!e.abierto) return false;
        const a = ajustes();
        if (a.ultimaRenovacion === e.fecha) return false;
        const l = productos();
        l.forEach(p => { p.stock = p.stockBase; });
        guardarProductos(l);
        a.ultimaRenovacion = e.fecha;
        guardarAjustes(a);
        return true;
    }

    // ---------- usuarios y sesión ----------
    function usuarios() {
        if (srv) return clonar(srv.usuarios);
        let l = leer(K.usuarios, null);
        if (!Array.isArray(l)) l = [];
        if (!l.some(u => u.email === ADMIN_SEMILLA.email)) {
            l.unshift(Object.assign({ creado: new Date().toISOString() }, ADMIN_SEMILLA));
            guardar(K.usuarios, l);
        }
        return l;
    }
    function hex(buf) { return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join(''); }
    async function derivar(pw, salt) {
        if (!(window.crypto && crypto.subtle)) throw new Error('Tu navegador no permite crypto. Abre el sitio con Live Server (http://127.0.0.1).');
        const enc = new TextEncoder();
        const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, key, 256);
        return hex(bits);
    }
    function saltAleatorio() { const a = new Uint8Array(16); crypto.getRandomValues(a); return hex(a); }

    function sesion() {
        const s = leerLocal(K.sesion, null);
        if (!s || !s.email) return null;
        if (srv) return token() ? { email: s.email, nombre: s.nombre, rol: s.rol } : null; // el servidor revisa el rol en cada acción
        const u = usuarios().find(x => x.email === s.email);
        if (!u) return null;
        return { email: u.email, nombre: u.nombre, rol: u.rol }; // el rol sale del registro, no de la sesión
    }
    function cerrarSesion() { try { localStorage.removeItem(K.sesion); localStorage.removeItem(TOKEN_K); } catch (e) {} }
    function abrirSesion(j) { // modo servidor: guarda el token y recarga el estado con el rol real
        guardarLocal(TOKEN_K, j.token); try { localStorage.setItem(TOKEN_K, j.token); } catch (e) {}
        guardarLocal(K.sesion, { email: j.usuario.email, nombre: j.usuario.nombre, rol: j.usuario.rol, ts: Date.now() });
        hidratar();
    }
    async function llamar(ruta, cuerpo) {
        try {
            const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
            return await r.json();
        } catch (e) { return { ok: false, error: 'No se pudo conectar con el servidor. ¿Sigue abierto «node server.js»?' }; }
    }

    // Freno básico contra intentos repetidos (solo del lado del navegador)
    function bloqueo() {
        const b = leer('digivary_intentos', { n: 0, hasta: 0 });
        const resta = Math.ceil((b.hasta - Date.now()) / 1000);
        return resta > 0 ? resta : 0;
    }
    function falloLogin() {
        const b = leer('digivary_intentos', { n: 0, hasta: 0 });
        b.n += 1;
        if (b.n >= 5) { b.hasta = Date.now() + 30000; b.n = 0; }
        guardar('digivary_intentos', b);
    }

    async function iniciarSesion(email, pw) {
        if (srv) {
            const j = await llamar('api/login', { email: email, password: pw });
            if (!j.ok) return { ok: false, error: j.error || 'No se pudo iniciar sesión.' };
            abrirSesion(j); return { ok: true, usuario: j.usuario };
        }
        const seg = bloqueo();
        if (seg) return { ok: false, error: 'Demasiados intentos. Espera ' + seg + ' s e inténtalo otra vez.' };
        email = String(email || '').trim().toLowerCase();
        const u = usuarios().find(x => x.email === email);
        let ok = false;
        if (u) { try { ok = (await derivar(pw, u.salt)) === u.hash; } catch (e) { return { ok: false, error: e.message }; } }
        if (!ok) { falloLogin(); return { ok: false, error: 'Correo o contraseña incorrectos.' }; }
        guardar('digivary_intentos', { n: 0, hasta: 0 });
        guardar(K.sesion, { email: u.email, ts: Date.now() });
        return { ok: true, usuario: { email: u.email, nombre: u.nombre, rol: u.rol } };
    }
    async function registrar(nombre, email, pw) {
        nombre = String(nombre || '').trim();
        email = String(email || '').trim().toLowerCase();
        if (nombre.length < 2) return { ok: false, error: 'Escribe tu nombre.' };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Correo no válido.' };
        if (String(pw).length < 8) return { ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' };
        if (srv) { // la cuenta se guarda en data/usuarios.json (contraseña cifrada)
            const j = await llamar('api/registrar', { nombre: nombre, email: email, password: pw });
            if (!j.ok) return { ok: false, error: j.error || 'No se pudo crear la cuenta.' };
            abrirSesion(j); return { ok: true, usuario: j.usuario };
        }
        const l = usuarios();
        if (l.some(u => u.email === email)) return { ok: false, error: 'Ya existe una cuenta con ese correo.' };
        let salt, hash;
        try { salt = saltAleatorio(); hash = await derivar(pw, salt); } catch (e) { return { ok: false, error: e.message }; }
        l.push({ nombre: nombre, email: email, salt: salt, hash: hash, rol: 'cliente', creado: new Date().toISOString() });
        if (!guardar(K.usuarios, l)) return { ok: false, error: 'No se pudo guardar la cuenta (almacenamiento lleno).' };
        guardar(K.sesion, { email: email, ts: Date.now() });
        return { ok: true, usuario: { email: email, nombre: nombre, rol: 'cliente' } };
    }

    // ---------- respaldo / restauración / SQL ----------
    function exportarJSON() {
        return JSON.stringify({
            version: 1, exportado: new Date().toISOString(),
            productos: productos(), pedidos: pedidos(), ventas: ventas(), mensajes: mensajes(), ajustes: ajustes(),
            usuarios: usuarios().map(u => ({ nombre: u.nombre, email: u.email, rol: u.rol, creado: u.creado }))
        }, null, 2);
    }
    function importarJSON(txt) {
        const d = JSON.parse(txt);
        if (!d || !Array.isArray(d.productos)) throw new Error('Archivo de respaldo no válido.');
        guardarProductos(d.productos);
        if (Array.isArray(d.pedidos)) guardarPedidos(d.pedidos);
        if (Array.isArray(d.mensajes)) guardarMensajes(d.mensajes);
        if (Array.isArray(d.ventas)) guardar(K.ventas, d.ventas);
        if (d.ajustes) guardarAjustes(d.ajustes);
    }
    function restablecer() {
        guardarProductos(productosSemilla());
        guardarAjustes(clonar(AJUSTES_DEFECTO));
    }
    const q = s => "'" + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
    function exportarSQL() {
        const L = [];
        L.push('-- DIGIVARY · Exportación generada desde el panel de control · ' + new Date().toISOString());
        L.push('-- Ejecútalo DESPUÉS de crear las tablas con bd_digivary.sql (versión v4: incluye columnas de entrega y la tabla ventas).');
        L.push('USE bd_digivary;');
        L.push('SET FOREIGN_KEY_CHECKS = 0;');
        L.push('CREATE TABLE IF NOT EXISTS ventas (id_venta INT PRIMARY KEY, id_pedido INT NOT NULL, fecha_venta DATETIME NOT NULL, total DECIMAL(10,2) NOT NULL, metodo_pago VARCHAR(40), tipo_entrega VARCHAR(20));');
        L.push('CREATE TABLE IF NOT EXISTS mensajes (id_mensaje INT PRIMARY KEY, tipo VARCHAR(20) NOT NULL, nombre VARCHAR(120), email VARCHAR(120), telefono VARCHAR(20), asunto VARCHAR(120), mensaje TEXT, detalle TEXT, valoracion TINYINT NOT NULL DEFAULT 0, leido TINYINT(1) NOT NULL DEFAULT 0, fecha_registro DATETIME NOT NULL);');
        L.push('DELETE FROM mensajes; DELETE FROM ventas;');
        L.push('DELETE FROM pedido_detalle; DELETE FROM pedidos; DELETE FROM productos; DELETE FROM categorias;');
        L.push('SET FOREIGN_KEY_CHECKS = 1;', '');
        L.push('INSERT INTO categorias (id_categoria, nombre, descripcion) VALUES');
        L.push(CATEGORIAS.map(c => '(' + c.idCategoria + ', ' + q(c.nombre) + ', ' + q(c.descripcion) + ')').join(',\n') + ';', '');
        const ps = productos();
        if (ps.length) {
            L.push('INSERT INTO productos (id_producto, id_categoria, nombre, descripcion, precio, stock, imagen_url, activo) VALUES');
            L.push(ps.map(p => '(' + [p.idProducto, p.idCategoria, q(p.nombre), q(p.descripcion), p.precio.toFixed(2), p.stock,
                q(p.imagenUrl.indexOf('data:') === 0 ? '' : p.imagenUrl), p.activo ? 1 : 0].join(', ') + ')').join(',\n') + ';', '');
        }
        const pd = pedidos();
        pd.forEach(o => {
            L.push('INSERT INTO pedidos (id_pedido, nombre_cliente, email, telefono, direccion, metodo_pago, total, fecha_registro, tipo_entrega, ciudad, costo_envio, hora_entrega, codigo_recojo, estado) VALUES (' +
                [o.idPedido, q(o.nombreCliente), q(o.email), q(o.telefono), q(o.direccion), q(o.metodoPago), Number(o.total).toFixed(2),
                    q(String(o.fecha).replace('T', ' ').slice(0, 19)), q(o.tipoEntrega || 'Delivery'), q(o.ciudad || ''), Number(o.costoEnvio || 0).toFixed(2),
                    q(o.horaEntrega || ''), o.codigoRecojo ? q(o.codigoRecojo) : 'NULL', q(estadoDe(o))].join(', ') + ');');
            (o.detalles || []).forEach(d => {
                const prod = ps.find(p => p.idProducto === d.idProducto) || ps.find(p => p.nombre === d.nombreProducto);
                if (!prod) return; // el producto fue eliminado: la FK no permite insertar la línea
                L.push('INSERT INTO pedido_detalle (id_pedido, id_producto, nombre_producto, precio_unitario, cantidad) VALUES (' +
                    [o.idPedido, prod.idProducto, q(d.nombreProducto), Number(d.precioUnitario).toFixed(2), d.cantidad].join(', ') + ');');
            });
        });
        ventas().forEach(v => {
            L.push('INSERT INTO ventas (id_venta, id_pedido, fecha_venta, total, metodo_pago, tipo_entrega) VALUES (' +
                [v.idVenta, v.idPedido, q(String(v.fecha).replace('T', ' ').slice(0, 19)), Number(v.total).toFixed(2), q(v.metodoPago), q(v.tipoEntrega)].join(', ') + ');');
        });
        mensajes().forEach(m => {
            L.push('INSERT INTO mensajes (id_mensaje, tipo, nombre, email, telefono, asunto, mensaje, detalle, valoracion, leido, fecha_registro) VALUES (' +
                [m.idMensaje, q(m.tipo), q(m.nombre), q(m.email), q(m.telefono), q(m.asunto), q(m.mensaje), q(JSON.stringify(m.detalle || {})),
                    m.valoracion, m.leido ? 1 : 0, q(String(m.fecha).replace('T', ' ').slice(0, 19))].join(', ') + ');');
        });
        L.push('', '-- Nota: las imágenes subidas desde tu equipo viven solo en el navegador; en SQL quedan vacías. Usa URL de imagen para que se exporten.');
        return L.join('\n') + '\n';
    }

    // Pedido del cliente actual (copia guardada al comprar + estado en vivo del servidor)
    function pedidoPropio(id) {
        id = Number(id);
        if (!srv) return pedidos().find(x => x.idPedido === id) || null;
        const mio = leerLocal(MIS_K, []).find(x => x.idPedido === id);
        const vivo = srv.pedidos.find(x => x.idPedido === id);
        if (!mio) return srv.admin && vivo ? clonar(vivo) : null;
        return vivo ? Object.assign({}, mio, { estado: vivo.estado, historial: vivo.historial, stockDescontado: vivo.stockDescontado }) : mio;
    }

    // ---------- API pública ----------
    window.DB = {
        modoServidor: () => !!srv, refrescar: refrescar, recargar: hidratar, pedidoPropio: pedidoPropio,
        K: K, TZ: TZ, CATEGORIAS: CATEGORIAS, DESC_DEFECTO: DESC_DEFECTO,
        productos: productos, guardarProductos: guardarProductos, productoGuardar: productoGuardar, productoEliminar: productoEliminar,
        pedidos: pedidos, guardarPedidos: guardarPedidos, estadoDe: estadoDe, ventas: ventas, disponible: disponible,
        zonas: zonas, horasDisponibles: horasDisponibles, pedidoCrear: pedidoCrear, pedidoAccion: pedidoAccion,
        mensajes: mensajes, guardarMensajes: guardarMensajes, mensajeAgregar: mensajeAgregar,
        ajustes: ajustes, guardarAjustes: guardarAjustes, AJUSTES_DEFECTO: AJUSTES_DEFECTO,
        estadoTienda: estadoTienda, textoHorario: textoHorario, textoDias: textoDias, fmtHora: fmtHora, NOMBRES_DIA: NOMBRES_DIA,
        renovarStockDiario: renovarStockDiario,
        usuarios: usuarios, sesion: sesion, cerrarSesion: cerrarSesion, iniciarSesion: iniciarSesion, registrar: registrar,
        exportarJSON: exportarJSON, importarJSON: importarJSON, exportarSQL: exportarSQL, restablecer: restablecer
    };

    // Catálogo que ve la tienda: solo productos activos. Se renueva solo en horario de atención.
    DB.renovarStockDiario();
    window.PRODUCTOS = DB.productos().filter(p => p.activo);
})();
