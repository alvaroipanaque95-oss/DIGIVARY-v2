// Panel de control DIGIVARY. Todo cambio se guarda al instante en la base de datos del navegador (js/db.js).
(function () {
    'use strict';
    const ses = DB.sesion();
    if (!ses || ses.rol !== 'admin') { location.replace('login.html'); return; }
    document.body.hidden = false;

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const soles = n => 'S/ ' + Number(n).toFixed(2);
    const SIN_IMG = 'img/sin-imagen.svg';
    const imgOnErr = `onerror="this.onerror=null;this.src='${SIN_IMG}'"`;
    const fecha = iso => { try { return new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; } };

    let toastT;
    function toast(msg, err) {
        const t = $('toast'); t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show');
        clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
    }
    function descargar(nombre, texto, tipo) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([texto], { type: tipo + ';charset=utf-8' }));
        a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    // ---------- usuario / sesión ----------
    $('sideUser').innerHTML = '<strong>' + esc(ses.nombre) + '</strong>' + esc(ses.email);
    $('btnSalirAdmin').addEventListener('click', () => { DB.cerrarSesion(); location.href = 'index.html'; });

    // ---------- navegación por secciones ----------
    const TITULOS = { resumen: 'Resumen', productos: 'Productos y stock', pedidos: 'Pedidos', mensajes: 'Mensajes de clientes', reportes: 'Reportes', clientes: 'Cuentas registradas', ajustes: 'Horario y contacto', datos: 'Base de datos' };
    function ir(sec) {
        if (!TITULOS[sec]) sec = 'resumen';
        document.querySelectorAll('.sec').forEach(s => s.classList.toggle('on', s.id === 'sec-' + sec));
        document.querySelectorAll('#sideNav a').forEach(a => a.classList.toggle('active', a.dataset.sec === sec));
        $('secTitulo').textContent = TITULOS[sec];
        $('side').classList.remove('open');
        ({ resumen: pintarResumen, productos: pintarProductos, pedidos: pintarPedidos, mensajes: pintarMensajes, reportes: pintarReportes, clientes: pintarClientes, ajustes: pintarAjustes, datos: pintarDatos })[sec]();
        window.scrollTo({ top: 0 });
    }
    window.addEventListener('hashchange', () => ir(location.hash.slice(1)));
    $('menuBtn').addEventListener('click', () => $('side').classList.toggle('open'));

    function estadoTop() {
        const e = DB.estadoTienda(), el = $('admEstado');
        el.classList.toggle('abierto', e.abierto);
        el.textContent = e.abierto ? '● Tienda abierta · cierra ' + e.cierra : '● Tienda cerrada · abre ' + e.proxima;
    }

    // ---------- RESUMEN ----------
    function badgeStock(p) {
        if (!p.activo) return '<span class="tag off">Oculto</span>';
        if (p.stock === 0) return '<span class="tag low">Agotado</span>';
        if (p.stock <= 5) return '<span class="tag low">Stock bajo · ' + p.stock + '</span>';
        if (p.stock <= 15) return '<span class="tag mid">' + p.stock + ' unid.</span>';
        return '<span class="tag">' + p.stock + ' unid.</span>';
    }
    function pintarResumen() {
        const ps = DB.productos(), pd = DB.pedidos();
        const visibles = ps.filter(p => p.activo), bajos = ps.filter(p => p.activo && p.stock <= 5);
        const unidades = ps.reduce((s, p) => s + p.stock, 0);
        const valor = ps.reduce((s, p) => s + p.stock * p.precio, 0);
        const ventas = pd.filter(o => DB.estadoDe(o) === 'Entregado').reduce((s, o) => s + Number(o.total || 0), 0);
        const pend = pd.filter(o => ['Pendiente', 'Enviado'].includes(DB.estadoDe(o))).length;
        $('sec-resumen').innerHTML = `
            <div class="kpis">
                <div class="kpi"><small>Productos</small><strong>${ps.length}</strong><span>${visibles.length} visibles en tienda</span></div>
                <div class="kpi"><small>Unidades en stock</small><strong>${unidades}</strong><span>Valor ${soles(valor)}</span></div>
                <div class="kpi ${bajos.length ? 'warn' : ''}"><small>Stock bajo o agotado</small><strong>${bajos.length}</strong><span>≤ 5 unidades</span></div>
                <div class="kpi"><small>Pedidos</small><strong>${pd.length}</strong><span>${pend} por entregar</span></div>
                <div class="kpi ${DB.mensajes().some(m => !m.leido) ? 'warn' : ''}"><small>Mensajes sin leer</small><strong>${DB.mensajes().filter(m => !m.leido).length}</strong><span>${DB.mensajes().length} en total</span></div>
                <div class="kpi"><small>Ventas registradas</small><strong>${soles(ventas)}</strong><span>${DB.usuarios().length} cuenta(s)</span></div>
            </div>
            <div class="cols2">
                <div class="panel-card"><h2>Atención al stock</h2>${bajos.length
                    ? bajos.map(p => `<div class="mini-row"><img src="${esc(p.imagenUrl || SIN_IMG)}" ${imgOnErr} alt=""><div class="grow"><strong>${esc(p.nombre)}</strong><span>${esc(p.nombreCategoria)}</span></div>${badgeStock(p)}</div>`).join('')
                    : '<p class="empty">Todo el stock está en buen nivel. 🎉</p>'}</div>
                <div class="panel-card"><h2>Últimos pedidos</h2>${pd.length
                    ? pd.slice(-5).reverse().map(o => `<div class="mini-row"><div class="grow"><strong>#${o.idPedido} · ${esc(o.nombreCliente)}</strong><span>${esc(fecha(o.fecha))}</span></div><strong>${soles(o.total)}</strong></div>`).join('')
                    : '<p class="empty">Aún no hay pedidos.</p>'}</div>
            </div>
            <div class="panel-card"><h2>Horario actual</h2><p>${esc(DB.textoHorario())} · Fuera de este horario la tienda no vende ni repone stock.</p></div>`;
    }

    // ---------- PRODUCTOS ----------
    const selCat = $('filtroCat'), pCat = $('pCat');
    DB.CATEGORIAS.forEach(c => {
        selCat.insertAdjacentHTML('beforeend', `<option value="${c.idCategoria}">${esc(c.nombre)}</option>`);
        pCat.insertAdjacentHTML('beforeend', `<option value="${c.idCategoria}">${esc(c.nombre)}</option>`);
    });
    ['buscar', 'filtroCat', 'filtroEstado'].forEach(id => $(id).addEventListener('input', pintarProductos));

    function pintarProductos() {
        const q = $('buscar').value.trim().toLowerCase(), cat = $('filtroCat').value, est = $('filtroEstado').value;
        const lista = DB.productos().filter(p =>
            (!q || p.nombre.toLowerCase().includes(q)) && (!cat || String(p.idCategoria) === cat) &&
            (!est || (est === 'activo' && p.activo) || (est === 'oculto' && !p.activo) || (est === 'bajo' && p.stock > 0 && p.stock <= 5) || (est === 'agotado' && p.stock === 0)));
        $('tblProductos').innerHTML = `<thead><tr><th>Producto</th><th>Precio (S/)</th><th>Stock actual</th><th>Stock diario</th><th>Visible</th><th>Acciones</th></tr></thead><tbody>` +
            (lista.length ? lista.map(p => `<tr class="${p.activo ? '' : 'oculto'}" data-id="${p.idProducto}">
                <td><div class="p-cell"><img src="${esc(p.imagenUrl || SIN_IMG)}" ${imgOnErr} alt=""><div><strong>${esc(p.nombre)}</strong><span>${esc(p.nombreCategoria)} · ${badgeStock(p)}</span></div></div></td>
                <td><input class="cell-in" data-campo="precio" type="number" min="0" step="0.10" value="${p.precio.toFixed(2)}" aria-label="Precio de ${esc(p.nombre)}"></td>
                <td><input class="cell-in" data-campo="stock" type="number" min="0" step="1" value="${p.stock}" aria-label="Stock de ${esc(p.nombre)}"></td>
                <td><input class="cell-in" data-campo="stockBase" type="number" min="0" step="1" value="${p.stockBase}" aria-label="Stock diario de ${esc(p.nombre)}"></td>
                <td><label class="sw"><input type="checkbox" data-campo="activo" ${p.activo ? 'checked' : ''} aria-label="Visible"><span></span></label></td>
                <td><div class="row-btns"><button class="ib" data-editar>Editar</button><button class="ib del" data-borrar>Eliminar</button></div></td></tr>`).join('')
                : '<tr><td colspan="6" class="empty" style="text-align:center">No hay productos con ese filtro.</td></tr>') + '</tbody>';
    }
    $('tblProductos').addEventListener('change', function (e) {
        const inp = e.target.closest('[data-campo]'); if (!inp) return;
        const id = Number(inp.closest('tr').dataset.id), p = DB.productos().find(x => x.idProducto === id); if (!p) return;
        const c = inp.dataset.campo;
        if (c === 'activo') p.activo = inp.checked;
        else {
            const v = Number(inp.value);
            if (!isFinite(v) || v < 0 || (c !== 'precio' && !Number.isInteger(v))) { toast('Valor no válido', true); pintarProductos(); return; }
            p[c] = v;
        }
        if (!DB.productoGuardar(p)) { toast('No se pudo guardar (almacenamiento lleno)', true); return; }
        toast('Guardado ✓');
        if (c === 'activo') pintarProductos(); else { inp.classList.add('saved'); setTimeout(() => inp.classList.remove('saved'), 900); }
    });
    $('tblProductos').addEventListener('click', function (e) {
        const tr = e.target.closest('tr[data-id]'); if (!tr) return;
        const id = Number(tr.dataset.id);
        if (e.target.closest('[data-editar]')) abrirModal(id);
        if (e.target.closest('[data-borrar]')) {
            const p = DB.productos().find(x => x.idProducto === id);
            if (confirm('¿Eliminar «' + p.nombre + '» definitivamente?\n(Si solo quieres quitarlo de la tienda, usa el interruptor «Visible».)')) {
                DB.productoEliminar(id); toast('Producto eliminado'); pintarProductos();
            }
        }
    });

    // ---------- Modal producto ----------
    let imgSubida = '';
    function previa(url) {
        const w = document.querySelector('.img-prev'), im = $('pPrev');
        if (url) { im.src = url; im.hidden = false; w.classList.add('tiene'); } else { im.removeAttribute('src'); im.hidden = true; w.classList.remove('tiene'); }
    }
    $('pPrev').addEventListener('error', function () { this.hidden = true; document.querySelector('.img-prev').classList.remove('tiene'); });
    function abrirModal(id) {
        const p = id ? DB.productos().find(x => x.idProducto === id) : null;
        $('modalTitulo').textContent = p ? 'Editar producto' : 'Agregar producto';
        $('pId').value = p ? p.idProducto : '';
        $('pNombre').value = p ? p.nombre : '';
        $('pCat').value = p ? p.idCategoria : DB.CATEGORIAS[0].idCategoria;
        $('pPrecio').value = p ? p.precio.toFixed(2) : '';
        $('pStock').value = p ? p.stock : '';
        $('pBase').value = p ? p.stockBase : '';
        $('pDesc').value = p ? (p.descripcion === DB.DESC_DEFECTO ? '' : p.descripcion) : '';
        $('pActivo').checked = p ? p.activo : true;
        imgSubida = p && p.imagenUrl.indexOf('data:') === 0 ? p.imagenUrl : '';
        $('pImg').value = p && !imgSubida ? p.imagenUrl : '';
        $('pFile').value = ''; $('pErr').textContent = '';
        previa(p ? p.imagenUrl : '');
        $('modal').hidden = false; document.body.style.overflow = 'hidden';
        setTimeout(() => $('pNombre').focus(), 50);
    }
    function cerrarModal() { $('modal').hidden = true; document.body.style.overflow = ''; }
    $('btnNuevo').addEventListener('click', () => abrirModal(null));
    document.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', cerrarModal));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').hidden) cerrarModal(); });
    $('pImg').addEventListener('input', function () { imgSubida = ''; previa(this.value.trim()); });
    $('pFile').addEventListener('change', function () {
        const f = this.files[0]; if (!f) return;
        if (!/^image\//.test(f.type)) { $('pErr').textContent = 'El archivo debe ser una imagen.'; return; }
        const fr = new FileReader();
        fr.onload = function () {
            const img = new Image();
            img.onload = function () {
                const s = Math.min(1, 700 / Math.max(img.width, img.height)), c = document.createElement('canvas');
                c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                imgSubida = c.toDataURL('image/jpeg', 0.78); $('pImg').value = ''; previa(imgSubida); $('pErr').textContent = '';
            };
            img.onerror = () => { $('pErr').textContent = 'No se pudo leer esa imagen.'; };
            img.src = fr.result;
        };
        fr.readAsDataURL(f);
    });
    $('formProducto').addEventListener('submit', function (e) {
        e.preventDefault();
        const nombre = $('pNombre').value.trim(), precio = Number($('pPrecio').value), stock = Number($('pStock').value);
        const baseTxt = $('pBase').value.trim(), base = baseTxt === '' ? stock : Number(baseTxt);
        const err = !nombre ? 'Escribe el nombre del producto.' :
            (!isFinite(precio) || $('pPrecio').value === '' || precio < 0) ? 'Precio no válido.' :
            (!Number.isInteger(stock) || stock < 0) ? 'El stock debe ser un número entero (0 o más).' :
            (!Number.isInteger(base) || base < 0) ? 'El stock diario debe ser un número entero (0 o más).' : '';
        if (err) { $('pErr').textContent = err; return; }
        const url = $('pImg').value.trim();
        const r = DB.productoGuardar({
            idProducto: $('pId').value ? Number($('pId').value) : null,
            idCategoria: Number($('pCat').value), nombre: nombre, precio: precio, stock: stock, stockBase: base,
            descripcion: $('pDesc').value, imagenUrl: imgSubida || url, activo: $('pActivo').checked
        });
        if (!r) { $('pErr').textContent = 'No se pudo guardar: el almacenamiento del navegador está lleno. Usa una URL de imagen en vez de subirla.'; return; }
        cerrarModal(); toast($('pId').value ? 'Producto actualizado ✓' : 'Producto agregado ✓'); pintarProductos();
    });

    // ---------- PEDIDOS (flujo: Pendiente → Enviado/Recogido → Entregado → venta registrada | Cancelada) ----------
    const estTag = e => e === 'Entregado' ? '' : e === 'Cancelada' ? 'low' : e === 'Enviado' ? 'mid' : 'off';
    function pintarPedidos() {
        const pd = DB.pedidos().slice().reverse();
        $('sec-pedidos').innerHTML = pd.length ? pd.map(o => {
            const est = DB.estadoDe(o), tienda = o.tipoEntrega === 'Tienda';
            const hora = o.horaEntrega && o.horaEntrega !== 'Lo antes posible' ? DB.fmtHora(o.horaEntrega) : (o.horaEntrega || '—');
            const acciones = est === 'Pendiente' ? (tienda
                    ? '<button class="btn btn-primary btn-sm" data-act="entregar">🏬 Entregar en tienda (validar código)</button>'
                    : '<button class="btn btn-primary btn-sm" data-act="enviar">🛵 Enviar pedido</button>') + '<button class="ib del" data-act="cancelar">✖ Cancelar</button>'
                : est === 'Enviado' ? '<button class="btn btn-primary btn-sm" data-act="entregar">✅ Marcar entregado</button><button class="ib del" data-act="cancelar">✖ No se entregó (cancelar)</button>'
                : '';
            const hist = (o.historial || []).map(h => `${esc(h.estado)} · ${esc(fecha(h.fecha))}`).join(' → ');
            return `<details class="order" data-id="${o.idPedido}">
            <summary><span class="oid">#${o.idPedido}</span><div class="grow"><strong>${esc(o.nombreCliente)}</strong><span>${esc(fecha(o.fecha))} · ${tienda ? '🏬 Tienda' : '🛵 ' + esc(o.ciudad || 'Delivery')} · ${esc(hora)}</span></div>
                <span class="tag ${estTag(est)}">${esc(est)}</span><strong>${soles(o.total)}</strong></summary>
            <div class="body"><div class="meta"><span>📧 ${esc(o.email)}</span><span>📞 ${esc(o.telefono)}</span><span>📍 ${esc(o.direccion)}</span><span>💳 ${esc(o.metodoPago)}</span>
                ${tienda && o.codigoRecojo ? `<span>🔑 Código de recojo: <strong>${esc(o.codigoRecojo)}</strong></span>` : ''}</div>
                <table><thead><tr><th>Producto</th><th>Precio</th><th>Cant.</th><th>Subtotal</th></tr></thead><tbody>${(o.detalles || []).map(d => `<tr><td>${esc(d.nombreProducto)}</td><td>${soles(d.precioUnitario)}</td><td>${d.cantidad}</td><td>${soles(d.subtotal)}</td></tr>`).join('')}
                ${o.costoEnvio ? `<tr><td colspan="3">Envío (${esc(o.ciudad)})</td><td>${soles(o.costoEnvio)}</td></tr>` : ''}<tr><td colspan="3"><strong>Total</strong></td><td><strong>${soles(o.total)}</strong></td></tr></tbody></table>
                ${hist ? `<p class="hint" style="margin:10px 0 0">${hist}</p>` : ''}
                <p class="hint" style="margin:6px 0 0">Stock: ${o.stockDescontado === false ? 'se descontará al ' + (tienda ? 'entregar en tienda' : 'enviar') : 'ya descontado'}.</p>
                <div class="acciones">${acciones}<button class="ib del" data-borrar-pedido style="margin-left:auto">Eliminar pedido</button></div></div></details>`;
        }).join('')
            : '<div class="panel-card"><p class="empty">Todavía no hay pedidos. Cuando un cliente confirme una compra aparecerá aquí.</p></div>';
        const pend = DB.pedidos().filter(o => ['Pendiente', 'Enviado'].includes(DB.estadoDe(o))).length;
        $('bdgPedidos').hidden = !pend; $('bdgPedidos').textContent = pend;
    }
    $('sec-pedidos').addEventListener('click', function (e) {
        const det = e.target.closest('.order'); if (!det) return;
        const id = Number(det.dataset.id);
        const act = e.target.closest('[data-act]');
        if (act) {
            const accion = act.dataset.act; let codigo = '';
            const o = DB.pedidos().find(x => x.idPedido === id);
            if (accion === 'cancelar' && !confirm('¿Cancelar el pedido #' + id + '? Si ya se había descontado stock, se devolverá.')) return;
            if (accion === 'entregar' && o.tipoEntrega === 'Tienda') {
                codigo = prompt('Pide al cliente su código de recojo e ingrésalo:'); if (codigo === null) return;
            }
            const r = DB.pedidoAccion(id, accion, codigo);
            if (!r.ok) { toast(r.error, true); return; }
            toast({ enviar: 'Pedido enviado · stock actualizado ✓', entregar: 'Entregado · venta registrada ✓', cancelar: 'Pedido cancelado' }[accion]);
            pintarPedidos(); const d = document.querySelector('.order[data-id="' + id + '"]'); if (d) d.open = true;
            return;
        }
        if (e.target.closest('[data-borrar-pedido]') && confirm('¿Eliminar el pedido #' + id + ' del historial?')) {
            DB.guardarPedidos(DB.pedidos().filter(o => o.idPedido !== id)); toast('Pedido eliminado'); pintarPedidos();
        }
    });

    // ---------- MENSAJES (formularios de la tienda) ----------
    const TIPO_TXT = { consulta: '💬 Consulta', encargo: '🎂 Encargo', opinion: '⭐ Opinión' };
    const estrellas = n => '★'.repeat(n) + '☆'.repeat(5 - n);
    function badgeMensajes() {
        const n = DB.mensajes().filter(m => !m.leido).length;
        $('bdgMsg').hidden = !n; $('bdgMsg').textContent = n;
    }
    function pintarMensajes() {
        const fT = ($('fmTipo') || {}).value || '', fE = ($('fmEstado') || {}).value || '';
        const todos = DB.mensajes().slice().reverse();
        const lista = todos.filter(m => (!fT || m.tipo === fT) && (!fE || (fE === 'nuevo' ? !m.leido : m.leido)));
        $('sec-mensajes').innerHTML = `<div class="toolbar">
            <select id="fmTipo" aria-label="Tipo"><option value="">Todos los tipos</option><option value="consulta" ${fT === 'consulta' ? 'selected' : ''}>Consultas</option><option value="encargo" ${fT === 'encargo' ? 'selected' : ''}>Encargos</option><option value="opinion" ${fT === 'opinion' ? 'selected' : ''}>Opiniones</option></select>
            <select id="fmEstado" aria-label="Estado"><option value="">Todos</option><option value="nuevo" ${fE === 'nuevo' ? 'selected' : ''}>Sin leer</option><option value="leido" ${fE === 'leido' ? 'selected' : ''}>Leídos</option></select>
            <span class="hint" style="margin:0;align-self:center">${lista.length} de ${todos.length} mensaje(s) · los envían tus clientes desde <a href="contacto.html" target="_blank" rel="noopener">Escríbenos</a></span></div>` +
            (lista.length ? lista.map(m => {
                const d = m.detalle || {};
                const num = String(m.telefono || '').replace(/\D/g, '');
                const waNum = num.length === 9 ? '51' + num : num;
                return `<details class="order msg ${m.leido ? '' : 'nuevo'}" data-id="${m.idMensaje}">
                <summary><span class="tag ${m.tipo === 'encargo' ? 'mid' : m.tipo === 'opinion' ? '' : 'off'}">${TIPO_TXT[m.tipo]}</span>
                    <div class="grow"><strong>${esc(m.nombre)}${m.leido ? '' : ' <i class="newdot" title="Sin leer"></i>'}</strong><span>${esc(m.asunto || '—')} · ${esc(fecha(m.fecha))}</span></div>
                    ${m.tipo === 'opinion' ? `<span class="rate">${estrellas(m.valoracion)}</span>` : ''}</summary>
                <div class="body"><div class="meta">${m.email ? `<span>📧 ${esc(m.email)}</span>` : ''}${m.telefono ? `<span>📞 ${esc(m.telefono)}</span>` : ''}
                    ${m.tipo === 'encargo' ? `<span>🎯 Cantidad: <strong>${esc(d.cantidad)}</strong></span><span>📅 Entrega: <strong>${esc(d.fechaEntrega)}</strong> (${esc(d.entrega)})</span>` : ''}</div>
                    <p class="msg-text">${esc(m.mensaje)}</p>
                    <div class="acciones">
                        ${m.email ? `<a class="ib" href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Re: ' + (m.asunto || 'Tu mensaje') + ' · DIGIVARY')}">✉ Responder</a>` : ''}
                        ${waNum ? `<a class="ib" target="_blank" rel="noopener" href="https://wa.me/${waNum}?text=${encodeURIComponent('Hola ' + m.nombre.split(' ')[0] + ', te escribimos de DIGIVARY sobre tu ' + (m.tipo === 'encargo' ? 'pedido por encargo' : 'mensaje') + '.')}">💬 WhatsApp</a>` : ''}
                        <button class="ib" data-leido>${m.leido ? 'Marcar sin leer' : 'Marcar leído'}</button>
                        <button class="ib del" data-borrar-msg>Eliminar</button></div></div></details>`;
            }).join('') : '<div class="panel-card"><p class="empty">No hay mensajes con este filtro. Cuando un cliente use los formularios de «Escríbenos» aparecerán aquí.</p></div>');
        badgeMensajes();
    }
    $('sec-mensajes').addEventListener('change', e => { if (e.target.id === 'fmTipo' || e.target.id === 'fmEstado') pintarMensajes(); });
    $('sec-mensajes').addEventListener('toggle', function (e) { // al abrir un mensaje se marca como leído
        const d = e.target; if (!d.open || !d.classList.contains('nuevo')) return;
        const l = DB.mensajes(), m = l.find(x => x.idMensaje === Number(d.dataset.id));
        if (m && !m.leido) { m.leido = true; DB.guardarMensajes(l); d.classList.remove('nuevo'); const dot = d.querySelector('.newdot'); if (dot) dot.remove(); badgeMensajes(); }
    }, true);
    $('sec-mensajes').addEventListener('click', function (e) {
        const det = e.target.closest('.msg'); if (!det) return;
        const id = Number(det.dataset.id);
        if (e.target.closest('[data-leido]')) {
            const l = DB.mensajes(), m = l.find(x => x.idMensaje === id); m.leido = !m.leido; DB.guardarMensajes(l);
            pintarMensajes(); const d = document.querySelector('.msg[data-id="' + id + '"]'); if (d) d.open = true;
        }
        if (e.target.closest('[data-borrar-msg]') && confirm('¿Eliminar este mensaje?')) { DB.guardarMensajes(DB.mensajes().filter(x => x.idMensaje !== id)); toast('Mensaje eliminado'); pintarMensajes(); }
    });

    // ---------- REPORTES ----------
    const rep = { per: '7', desde: '', hasta: '' };
    const diaLima = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: DB.TZ });
    const hoyLima = () => new Date().toLocaleDateString('en-CA', { timeZone: DB.TZ });
    const sumaDias = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    function rangoRep() {
        const h = hoyLima();
        if (rep.per === 'hoy') return [h, h];
        if (rep.per === '7') return [sumaDias(h, -6), h];
        if (rep.per === '30') return [sumaDias(h, -29), h];
        if (rep.per === 'custom') return [rep.desde || '0000-01-01', rep.hasta || h];
        return ['0000-01-01', '9999-12-31'];
    }
    const csvCelda = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const aCSV = filas => '﻿' + filas.map(f => f.map(csvCelda).join(',')).join('\r\n');
    const hbar = (v, max, cls) => `<div class="hb"><i class="${cls || ''}" style="width:${max ? Math.max(2, v / max * 100) : 0}%"></i></div>`;

    function datosRep() {
        const [d0, d1] = rangoRep(), prods = DB.productos();
        const todos = DB.pedidos(), fv = o => o.fechaVenta || o.fecha;
        const pedidos = todos.filter(o => { const d = diaLima(o.fecha); return d >= d0 && d <= d1; });          // pedidos creados en el periodo
        const validos = todos.filter(o => DB.estadoDe(o) === 'Entregado' && (d => d >= d0 && d <= d1)(diaLima(fv(o)))); // ventas = entregados
        const lineas = [];
        validos.forEach(o => (o.detalles || []).forEach(dt => {
            const p = prods.find(x => x.idProducto === dt.idProducto) || prods.find(x => x.nombre === dt.nombreProducto);
            lineas.push({ pedido: o, d: dt, cat: p ? p.nombreCategoria : 'Otros / eliminados' });
        }));
        return { d0, d1, pedidos, validos, lineas, prods };
    }
    function agrupar(arr, fn) { const m = {}; arr.forEach(x => { const k = fn(x); (m[k] = m[k] || []).push(x); }); return m; }

    function pintarReportes() {
        const R = datosRep(), { validos, pedidos, lineas, prods } = R;
        const ventas = validos.reduce((s, o) => s + Number(o.total || 0), 0);
        const unid = lineas.reduce((s, l) => s + Number(l.d.cantidad || 0), 0);
        const ticket = validos.length ? ventas / validos.length : 0;
        const canc = pedidos.filter(o => DB.estadoDe(o) === 'Cancelada').length;
        const porEnt = pedidos.filter(o => ['Pendiente', 'Enviado'].includes(DB.estadoDe(o)));
        const montoPorEnt = porEnt.reduce((s, o) => s + Number(o.total || 0), 0);
        const etiqueta = rep.per === 'todo' ? 'Todo el historial' : R.d0 + ' al ' + R.d1;

        // ventas por día
        const porDia = {}; validos.forEach(o => { const d = diaLima(o.fechaVenta || o.fecha); porDia[d] = (porDia[d] || 0) + Number(o.total || 0); });
        let dias = []; 
        if (rep.per === 'todo') { dias = Object.keys(porDia).sort().slice(-45); }
        else { for (let d = R.d0; d <= R.d1 && dias.length < 120; d = sumaDias(d, 1)) dias.push(d); }
        const maxD = Math.max.apply(null, dias.map(d => porDia[d] || 0).concat([1]));
        const W = 640, H = 210, bw = dias.length ? W / dias.length : W;
        const paso = Math.ceil(dias.length / 8);
        const chart = dias.length ? `<svg viewBox="0 0 ${W} ${H + 26}" class="chart" role="img" aria-label="Ventas por día">` +
            dias.map((d, i) => { const v = porDia[d] || 0, h = v / maxD * H; return `<g><rect class="bar" x="${(i * bw + bw * .12).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw * .76).toFixed(1)}" height="${h.toFixed(1)}" rx="3"><title>${d}: ${soles(v)}</title></rect>${i % paso === 0 ? `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H + 16}" text-anchor="middle">${d.slice(5)}</text>` : ''}</g>`; }).join('') +
            `<text x="2" y="12" class="max">${soles(maxD)}</text></svg>` : '<p class="empty">Sin datos para graficar.</p>';

        // top productos
        const gp = agrupar(lineas, l => l.d.nombreProducto);
        const top = Object.keys(gp).map(n => ({ n, u: gp[n].reduce((s, l) => s + Number(l.d.cantidad), 0), t: gp[n].reduce((s, l) => s + Number(l.d.subtotal || l.d.cantidad * l.d.precioUnitario), 0) })).sort((a, b) => b.t - a.t);
        const maxTop = top.length ? top[0].t : 0;
        // categorías
        const gc = agrupar(lineas, l => l.cat);
        const cats = Object.keys(gc).map(n => ({ n, t: gc[n].reduce((s, l) => s + Number(l.d.subtotal || l.d.cantidad * l.d.precioUnitario), 0), u: gc[n].reduce((s, l) => s + Number(l.d.cantidad), 0) })).sort((a, b) => b.t - a.t);
        const totCat = cats.reduce((s, c) => s + c.t, 0);
        // pagos
        const gm = agrupar(validos, o => o.metodoPago || '—');
        const pagos = Object.keys(gm).map(n => ({ n, c: gm[n].length, t: gm[n].reduce((s, o) => s + Number(o.total), 0) })).sort((a, b) => b.t - a.t);
        // estados
        const ge = agrupar(pedidos, o => DB.estadoDe(o));
        // inventario
        const inv = prods.map(p => ({ p, valor: p.stock * p.precio }));
        const valorInv = inv.reduce((s, x) => s + x.valor, 0);
        // opiniones
        const ops = DB.mensajes().filter(m => m.tipo === 'opinion' && m.valoracion).filter(m => { const d = diaLima(m.fecha); return d >= R.d0 && d <= R.d1; });
        const prom = ops.length ? ops.reduce((s, m) => s + m.valoracion, 0) / ops.length : 0;
        const msgs = DB.mensajes().filter(m => { const d = diaLima(m.fecha); return d >= R.d0 && d <= R.d1; });

        $('sec-reportes').innerHTML = `
        <div class="rep-controls">
            <div class="chips" id="repChips">${[['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días'], ['todo', 'Todo'], ['custom', 'Rango']].map(([v, t]) => `<button type="button" class="chip-b ${rep.per === v ? 'on' : ''}" data-per="${v}">${t}</button>`).join('')}</div>
            ${rep.per === 'custom' ? `<label class="f inl">Desde<input type="date" id="repDesde" value="${esc(rep.desde)}"></label><label class="f inl">Hasta<input type="date" id="repHasta" value="${esc(rep.hasta)}"></label>` : ''}
            <div class="row-btns" style="margin-left:auto"><button class="btn btn-ghost-dark btn-sm" id="repCsvV">⬇ CSV ventas</button><button class="btn btn-ghost-dark btn-sm" id="repCsvI">⬇ CSV inventario</button><button class="btn btn-primary btn-sm" id="repPrint">🖨 Imprimir / PDF</button></div>
        </div>
        <div class="rep-title"><h2>Reporte DIGIVARY</h2><span>${esc(etiqueta)} · generado ${esc(fecha(new Date().toISOString()))}</span></div>
        <div class="kpis">
            <div class="kpi"><small>Ventas</small><strong>${soles(ventas)}</strong><span>${validos.length} venta(s) entregada(s)</span></div>
            <div class="kpi"><small>Ticket promedio</small><strong>${soles(ticket)}</strong><span>por pedido</span></div>
            <div class="kpi"><small>Unidades vendidas</small><strong>${unid}</strong><span>${top.length} producto(s) distintos</span></div>
            <div class="kpi"><small>Por entregar</small><strong>${porEnt.length}</strong><span>${soles(montoPorEnt)} pendientes</span></div>
            <div class="kpi ${canc ? 'warn' : ''}"><small>Canceladas</small><strong>${canc}</strong><span>no cuentan en ventas</span></div>
            <div class="kpi"><small>Valoración media</small><strong>${ops.length ? prom.toFixed(1) + ' ★' : '—'}</strong><span>${ops.length} opinión(es) · ${msgs.length} mensaje(s)</span></div>
        </div>
        <div class="panel-card"><h2>Ventas por día</h2>${chart}</div>
        <div class="cols2">
            <div class="panel-card"><h2>Productos más vendidos</h2>${top.length ? top.slice(0, 8).map(x => `<div class="rrow"><span class="n">${esc(x.n)}</span><span class="v">${x.u} u · ${soles(x.t)}</span>${hbar(x.t, maxTop)}</div>`).join('') : '<p class="empty">Sin ventas en este periodo.</p>'}</div>
            <div class="panel-card"><h2>Ventas por categoría</h2>${cats.length ? cats.map(c => `<div class="rrow"><span class="n">${esc(c.n)}</span><span class="v">${soles(c.t)} · ${totCat ? (c.t / totCat * 100).toFixed(0) : 0}%</span>${hbar(c.t, cats[0].t, 'alt')}</div>`).join('') : '<p class="empty">Sin ventas en este periodo.</p>'}</div>
        </div>
        <div class="cols2">
            <div class="panel-card"><h2>Método de pago (ventas)</h2>${pagos.length ? pagos.map(p => `<div class="rrow"><span class="n">${esc(p.n)}</span><span class="v">${p.c} pedido(s) · ${soles(p.t)}</span>${hbar(p.t, pagos[0].t)}</div>`).join('') : '<p class="empty">Sin ventas en este periodo.</p>'}</div>
            <div class="panel-card"><h2>Estado de los pedidos creados</h2>${Object.keys(ge).length ? Object.keys(ge).map(k => `<div class="mini-row"><div class="grow"><strong>${esc(k)}</strong></div><span class="tag ${k === 'Entregado' ? '' : k === 'Cancelada' ? 'low' : 'mid'}">${ge[k].length}</span></div>`).join('') : '<p class="empty">Sin pedidos en este periodo.</p>'}</div>
        </div>
        <div class="panel-card"><h2>Inventario actual</h2><p class="hint">Valor del stock: <strong>${soles(valorInv)}</strong> · ${prods.filter(p => p.stock === 0).length} agotado(s) · ${prods.filter(p => p.stock > 0 && p.stock <= 5).length} con stock bajo</p>
            <div class="tbl-wrap"><table class="tbl" style="min-width:560px"><thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Valor</th><th>Estado</th></tr></thead><tbody>${inv.map(x => `<tr><td>${esc(x.p.nombre)}</td><td>${esc(x.p.nombreCategoria)}</td><td>${soles(x.p.precio)}</td><td>${x.p.stock}</td><td>${soles(x.valor)}</td><td>${badgeStock(x.p)}</td></tr>`).join('')}</tbody></table></div></div>`;
        rep._R = R;
    }
    $('sec-reportes').addEventListener('click', function (e) {
        const c = e.target.closest('[data-per]');
        if (c) { rep.per = c.dataset.per; pintarReportes(); return; }
        if (e.target.closest('#repPrint')) { window.print(); return; }
        const R = rep._R || datosRep(), tag = rep.per === 'todo' ? 'todo' : R.d0 + '_a_' + R.d1;
        if (e.target.closest('#repCsvV')) {
            const filas = [['Pedido', 'Fecha venta', 'Cliente', 'Email', 'Teléfono', 'Pago', 'Entrega', 'Ciudad', 'Costo envío', 'Estado', 'Producto', 'Categoría', 'Precio unit.', 'Cantidad', 'Subtotal']];
            R.lineas.forEach(l => filas.push([l.pedido.idPedido, diaLima(l.pedido.fechaVenta || l.pedido.fecha), l.pedido.nombreCliente, l.pedido.email, l.pedido.telefono, l.pedido.metodoPago, l.pedido.tipoEntrega || 'Delivery', l.pedido.ciudad || '', Number(l.pedido.costoEnvio || 0).toFixed(2), DB.estadoDe(l.pedido), l.d.nombreProducto, l.cat, Number(l.d.precioUnitario).toFixed(2), l.d.cantidad, Number(l.d.subtotal || l.d.cantidad * l.d.precioUnitario).toFixed(2)]));
            descargar('digivary_ventas_' + tag + '.csv', aCSV(filas), 'text/csv'); toast('CSV de ventas descargado ✓');
        }
        if (e.target.closest('#repCsvI')) {
            const filas = [['ID', 'Producto', 'Categoría', 'Precio', 'Stock actual', 'Stock diario', 'Valor stock', 'Visible']];
            R.prods.forEach(p => filas.push([p.idProducto, p.nombre, p.nombreCategoria, p.precio.toFixed(2), p.stock, p.stockBase, (p.stock * p.precio).toFixed(2), p.activo ? 'Sí' : 'No']));
            descargar('digivary_inventario_' + hoyLima() + '.csv', aCSV(filas), 'text/csv'); toast('CSV de inventario descargado ✓');
        }
    });
    $('sec-reportes').addEventListener('change', function (e) {
        if (e.target.id === 'repDesde') { rep.desde = e.target.value; pintarReportes(); }
        if (e.target.id === 'repHasta') { rep.hasta = e.target.value; pintarReportes(); }
    });

    // ---------- CUENTAS ----------
    function pintarClientes() {
        const us = DB.usuarios();
        $('sec-clientes').innerHTML = `<p class="hint">Las contraseñas se guardan cifradas (hash); nunca se pueden ver.</p><div class="tbl-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Creada</th></tr></thead><tbody>` +
            us.map(u => `<tr><td><strong>${esc(u.nombre)}</strong></td><td>${esc(u.email)}</td><td><span class="tag ${u.rol === 'admin' ? 'mid' : ''}">${esc(u.rol)}</span></td><td>${u.creado ? esc(fecha(u.creado)) : '—'}</td></tr>`).join('') + '</tbody></table></div>';
    }

    // ---------- AJUSTES ----------
    const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];
    function pintarAjustes() {
        const a = DB.ajustes();
        $('diasChk').innerHTML = ORDEN_DIAS.map(d => `<label><input type="checkbox" value="${d}" ${a.horario.dias.includes(d) ? 'checked' : ''}><span>${DB.NOMBRES_DIA[d].slice(0, 3)}</span></label>`).join('');
        $('hApertura').value = a.horario.apertura; $('hCierre').value = a.horario.cierre; $('waNumero').value = a.whatsapp;
        $('waPrev').textContent = 'wa.me/' + a.whatsapp;
        $('zonasTxt').value = a.zonas.map(z => z.ciudad + ' ; ' + Number(z.costo).toFixed(2)).join('\n');
    }
    $('waNumero').addEventListener('input', function () { $('waPrev').textContent = 'wa.me/' + this.value.replace(/\D/g, ''); });
    $('formAjustes').addEventListener('submit', function (e) {
        e.preventDefault();
        const a = DB.ajustes();
        const dias = Array.from($('diasChk').querySelectorAll('input:checked')).map(i => Number(i.value));
        if (!dias.length) { toast('Elige al menos un día de atención', true); return; }
        if ($('hApertura').value >= $('hCierre').value) { toast('El cierre debe ser después de la apertura', true); return; }
        const wa = $('waNumero').value.replace(/\D/g, '');
        if (wa.length < 8) { toast('Número de WhatsApp no válido', true); return; }
        const zonas = [];
        for (const linea of $('zonasTxt').value.split('\n')) {
            if (!linea.trim()) continue;
            const m = linea.split(';'), costo = Number((m[1] || '').replace(',', '.').trim());
            if (!m[0].trim() || m.length < 2 || !isFinite(costo) || costo < 0) { toast('Zona no válida: «' + linea.trim() + '». Usa «Ciudad ; 5.00»', true); return; }
            zonas.push({ ciudad: m[0].trim(), costo: Math.round(costo * 100) / 100 });
        }
        a.zonas = zonas;
        a.horario = { dias: dias, apertura: $('hApertura').value, cierre: $('hCierre').value }; a.whatsapp = wa;
        DB.guardarAjustes(a); estadoTop(); toast('Ajustes guardados ✓');
    });
    $('btnRenovar').addEventListener('click', function () {
        if (!confirm('Esto repondrá el stock de TODOS los productos a su «stock diario». ¿Continuar?')) return;
        const l = DB.productos(); l.forEach(p => { p.stock = p.stockBase; }); DB.guardarProductos(l);
        const a = DB.ajustes(); a.ultimaRenovacion = DB.estadoTienda().abierto ? DB.estadoTienda().fecha : a.ultimaRenovacion; DB.guardarAjustes(a);
        toast('Stock repuesto ✓');
    });

    // ---------- BASE DE DATOS ----------
    function pintarDatos() {
        let bytes = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); bytes += (k.length + localStorage.getItem(k).length) * 2; } } catch (e) {}
        const mb = bytes / 1048576, pct = Math.min(100, mb / 5 * 100);
        $('sec-datos').innerHTML = `
            <div class="panel-card"><h2>Tu base de datos</h2>
                <p class="hint">${DB.modoServidor() ? '🟢 <strong>Modo servidor activo:</strong> productos, pedidos, cuentas, mensajes y ajustes se guardan automáticamente en la carpeta <code>data/</code> de tu proyecto (<code>usuarios.json</code>, <code>pedidos.json</code>…). Los pedidos de cualquier cliente aparecen aquí solos.' : '🟠 <strong>Modo local:</strong> los datos se guardan solo en este navegador. Para que los pedidos y cuentas de otros clientes lleguen aquí y a tus archivos, inicia el proyecto con <code>node server.js</code>.'} Para llevarlos a MySQL (<code>bd_digivary.sql</code>) exporta el script SQL.</p>
                <div class="meter"><i style="width:${pct.toFixed(1)}%"></i></div><small class="hint">Espacio usado: ${mb.toFixed(2)} MB de ~5 MB · ${DB.productos().length} productos · ${DB.pedidos().length} pedidos · ${DB.usuarios().length} cuentas</small></div>
            <div class="data-grid">
                <div class="data-card"><h3>📤 Exportar SQL</h3><p>Genera <code>digivary_export.sql</code> con categorías, productos y pedidos listos para MySQL.</p><button class="btn btn-primary btn-sm" id="dSql">Descargar .sql</button></div>
                <div class="data-card"><h3>💾 Respaldo (JSON)</h3><p>Copia de seguridad completa para guardar o mover a otro navegador/equipo.</p><button class="btn btn-ghost-dark btn-sm" id="dJson">Descargar respaldo</button></div>
                <div class="data-card"><h3>📥 Restaurar respaldo</h3><p>Carga un archivo JSON descargado antes. Reemplaza productos, pedidos y ajustes.</p><label class="btn btn-ghost-dark btn-sm up">Elegir archivo<input type="file" id="dImp" accept="application/json,.json" hidden></label></div>
                <div class="data-card"><h3>♻️ Datos de ejemplo</h3><p>Vuelve al catálogo original de 12 productos y al horario por defecto. Los pedidos se conservan.</p><button class="btn btn-ghost-dark btn-sm" id="dReset">Restablecer</button></div>
            </div>`;
        $('dSql').onclick = () => { descargar('digivary_export.sql', DB.exportarSQL(), 'text/sql'); toast('SQL descargado ✓'); };
        $('dJson').onclick = () => { descargar('digivary_respaldo_' + new Date().toISOString().slice(0, 10) + '.json', DB.exportarJSON(), 'application/json'); toast('Respaldo descargado ✓'); };
        $('dImp').onchange = function () {
            const f = this.files[0]; if (!f) return;
            const fr = new FileReader();
            fr.onload = () => { try { if (!confirm('Esto reemplazará tus productos, pedidos y ajustes actuales. ¿Continuar?')) return; DB.importarJSON(fr.result); toast('Respaldo restaurado ✓'); pintarDatos(); estadoTop(); } catch (e) { toast(e.message || 'Archivo no válido', true); } };
            fr.readAsText(f);
        };
        $('dReset').onclick = () => { if (confirm('¿Volver al catálogo de ejemplo? Perderás los productos que agregaste o cambiaste.')) { DB.restablecer(); toast('Datos de ejemplo restaurados'); pintarDatos(); estadoTop(); } };
    }

    estadoTop(); setInterval(estadoTop, 30000);
    // Modo servidor: busca pedidos/mensajes nuevos cada 5 s y repinta la sección abierta
    if (DB.modoServidor()) setInterval(() => {
        DB.refrescar().then(cambio => {
            if (!cambio) return;
            const a = document.activeElement, s = location.hash.slice(1) || 'resumen';
            const libre = $('modal').hidden && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !document.querySelector('details.order[open]');
            if (libre) { if (['resumen', 'productos', 'mensajes'].includes(s)) ir(s); pintarPedidos(); if (s === 'pedidos') ir(s); }
            badgeMensajes();
        });
    }, 5000);
    window.addEventListener('storage', () => { const s = location.hash.slice(1) || 'resumen'; if (['resumen', 'productos', 'pedidos', 'mensajes'].includes(s) && $('modal').hidden) ir(s); });
    pintarPedidos(); badgeMensajes(); // actualiza las insignias
    ir(location.hash.slice(1));
})();
