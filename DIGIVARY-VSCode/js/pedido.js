document.addEventListener('DOMContentLoaded', function () {
    const id = parseInt(new URLSearchParams(location.search).get('id'), 10);
    const p = DB.pedidoPropio(id);
    const main = document.getElementById('pedidoMain');
    if (!p) {
        main.innerHTML = '<div class="alert alert-error">El pedido consultado no existe. Verifica el enlace.</div><a href="productos.html" class="btn btn-primary">Ir al catálogo</a>';
        return;
    }
    const fecha = new Date(p.fecha).toLocaleString('es-PE', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const tienda = p.tipoEntrega === 'Tienda';
    const est = DB.estadoDe(p);
    const hora = p.horaEntrega && p.horaEntrega !== 'Lo antes posible' ? DB.fmtHora(p.horaEntrega) : 'Lo antes posible';
    // Seguimiento: Pedido → (Enviado) → Entregado, o Cancelada
    const pasos = tienda ? [['Pedido recibido', 'Pendiente'], ['Recogido', 'Entregado']] : [['Pedido recibido', 'Pendiente'], ['Enviado', 'Enviado'], ['Entregado', 'Entregado']];
    const nivel = { Pendiente: 0, Enviado: 1, Entregado: tienda ? 1 : 2 };
    let seg;
    if (est === 'Cancelada') seg = pasos.map((s, i) => `<li class="${i === 0 ? 'on' : 'bad'}">${i === 0 ? s[0] : 'Cancelada'}</li>`).slice(0, 2);
    else seg = pasos.map((s, i) => `<li class="${i <= nivel[est] ? 'on' : ''}${i === nivel[est] ? ' now' : ''}">${s[0]}</li>`);
    main.innerHTML = `<div class="order-confirmation">
        <div class="order-banner">
            <div><span class="order-label">Número de pedido</span><span class="order-id">#${p.idPedido}</span></div>
            <div class="order-date"><span class="order-label">Registrado el</span><strong>${esc(fecha)}</strong></div>
        </div>
        <ol class="track">${seg.join('')}</ol>
        ${tienda && p.codigoRecojo && est !== 'Cancelada' ? `<div class="code-box"><small>Tu código de recojo</small><strong>${esc(p.codigoRecojo)}</strong><small style="text-transform:none;letter-spacing:0;margin-top:4px">Muéstralo en tienda${est === 'Entregado' ? ' (ya fue usado)' : ''}</small></div>` : ''}
        <div class="order-meta">
            <div class="info-row"><span class="ico">&#128100;</span><div><strong>Cliente</strong><p>${esc(p.nombreCliente)}</p></div></div>
            <div class="info-row"><span class="ico">&#128231;</span><div><strong>Contacto</strong><p>${esc(p.email)} &middot; ${esc(p.telefono)}</p></div></div>
            <div class="info-row"><span class="ico">${tienda ? '&#127980;' : '&#128757;'}</span><div><strong>${tienda ? 'Recojo en tienda' : 'Delivery · ' + esc(p.ciudad || '')}</strong><p>${tienda ? 'Sin costo' : esc(p.direccion)}</p></div></div>
            <div class="info-row"><span class="ico">&#128339;</span><div><strong>Hora</strong><p>${esc(hora)}</p></div></div>
            <div class="info-row"><span class="ico">&#128176;</span><div><strong>Método de pago</strong><p>${esc(p.metodoPago)}</p></div></div>
        </div>
        <div class="cart-table-wrap"><table class="cart-table">
            <thead><tr><th>Producto</th><th>Precio unitario</th><th>Cantidad</th><th class="th-right">Subtotal</th></tr></thead>
            <tbody>${p.detalles.map(d => `<tr><td><strong>${esc(d.nombreProducto)}</strong></td><td>${soles(d.precioUnitario)}</td><td>${d.cantidad}</td><td class="td-strong">${soles(d.subtotal)}</td></tr>`).join('')}
            ${p.costoEnvio ? `<tr><td colspan="3">Envío (${esc(p.ciudad)})</td><td class="td-strong">${soles(p.costoEnvio)}</td></tr>` : ''}
            <tr class="row-total"><td colspan="3">TOTAL</td><td class="td-strong">${soles(p.total)}</td></tr></tbody></table></div>
        <div class="order-actions">
            <a href="productos.html" class="btn btn-primary">Seguir comprando</a>
            <a href="index.html" class="btn btn-ghost-dark">Volver al inicio</a>
        </div></div>`;
});
