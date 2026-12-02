document.addEventListener('DOMContentLoaded', function () {
    const items = itemsDetallados();
    if (!items.length) { location.replace('carrito.html'); return; }
    const $ = id => document.getElementById(id);
    const f = $('formPedido'), btn = $('btnConfirmar'), aviso = $('avisoHorario');
    const sub = totalCarrito();
    $('miniLista').innerHTML = items.map(i =>
        `<li><span class="mini-qty">${i.cantidad} &times;</span> ${esc(i.producto.nombre)} <strong>${soles(i.subtotal)}</strong></li>`).join('');
    $('subCheckout').textContent = soles(sub);

    // Zonas de delivery y horas disponibles (dentro del horario de atención)
    const zonas = DB.zonas();
    $('ciudad').innerHTML = '<option value="">Elige tu ciudad / distrito…</option>' +
        zonas.map(z => `<option value="${esc(z.ciudad)}">${esc(z.ciudad)} · ${soles(z.costo)}</option>`).join('');
    $('hora').innerHTML = '<option>Lo antes posible</option>' +
        DB.horasDisponibles().map(h => `<option value="${h}">${esc(DB.fmtHora(h))}</option>`).join('');

    const ses = DB.sesion();
    if (ses) { if (!f.nombreCliente.value) f.nombreCliente.value = ses.nombre; if (!f.email.value) f.email.value = ses.email; }

    function tipo() { return f.tipoEntrega.value; }
    function costo() {
        if (tipo() === 'Tienda') return 0;
        const z = zonas.find(x => x.ciudad === f.ciudad.value);
        return z ? Number(z.costo) : null;
    }
    function actualizar() {
        const tienda = tipo() === 'Tienda', c = costo();
        $('bloqueDelivery').hidden = tienda; $('bloqueTienda').hidden = !tienda;
        f.ciudad.required = !tienda; f.direccion.required = !tienda;
        $('envioLabel').textContent = tienda ? 'Recojo en tienda' : 'Envío' + (f.ciudad.value ? ' (' + f.ciudad.value + ')' : '');
        $('envioChip').textContent = c === null ? 'Elige tu ciudad' : soles(c);
        $('envioCheckout').textContent = tienda ? 'Gratis' : c === null ? '—' : soles(c);
        const total = sub + (c || 0);
        $('totalCheckout').textContent = soles(total);
        btn.textContent = 'Confirmar pedido · ' + soles(total);
    }
    f.addEventListener('change', actualizar); actualizar();

    function revisarHorario() {
        const e = DB.estadoTienda();
        aviso.innerHTML = e.abierto ? '' : `<div class="alert alert-closed"><strong>Estamos fuera del horario de atención.</strong> Puedes dejar tu pedido ahora: lo atenderemos ${esc(e.proxima)}<br>Horario: ${esc(DB.textoHorario())}</div>`;
    }
    revisarHorario();
    document.addEventListener('digivary:estado', revisarHorario);

    f.addEventListener('submit', function (e) {
        e.preventDefault();
        const r = DB.pedidoCrear({
            nombreCliente: f.nombreCliente.value.trim(), email: f.email.value.trim(), telefono: f.telefono.value.trim(),
            tipoEntrega: tipo(), ciudad: f.ciudad.value, direccion: f.direccion.value.trim(),
            hora: f.hora.value, metodoPago: f.metodoPago.value, cuenta: ses ? ses.email : null, items: items
        });
        if (!r.ok) {
            aviso.innerHTML = '<div class="alert alert-error">' + esc(r.error) + '</div>';
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (r.stock) setTimeout(() => { location.href = 'carrito.html'; }, 2500);
            return;
        }
        vaciarCarrito();
        location.href = 'pedido-confirmado.html?id=' + r.pedido.idPedido;
    });
});
