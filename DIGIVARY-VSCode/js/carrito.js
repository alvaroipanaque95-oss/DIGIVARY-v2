function renderCarrito() {
    const main = document.getElementById('carritoMain');
    const items = itemsDetallados();
    if (!items.length) {
        main.innerHTML = `<div class="empty-state cart-empty"><span class="big">&#128722;</span>
            Tu carrito está vacío.<br><a href="productos.html" class="btn btn-primary">Ir al Catálogo</a></div>`;
        return;
    }
    main.innerHTML = `<div class="cart-layout">
        <div class="cart-table-wrap"><table class="cart-table">
            <thead><tr><th>Producto</th><th>Precio unitario</th><th>Cantidad</th><th class="th-right">Subtotal</th><th></th></tr></thead>
            <tbody>${items.map(i => `<tr>
                <td class="td-product">
                    <img class="cart-thumb" src="${esc(i.producto.imagenUrl || PLACEHOLDER)}" alt="${esc(i.producto.nombre)}"
                         onerror="this.onerror=null; this.src='${FALLBACK_IMG}';">
                    <div><strong>${esc(i.producto.nombre)}</strong><span class="cart-cat">${esc(i.producto.nombreCategoria)}</span></div>
                </td>
                <td>${soles(i.producto.precio)}</td>
                <td>
                    <form class="qty-update-form" data-id="${i.producto.idProducto}">
                        <input class="qty-input" type="number" value="${i.cantidad}" min="1" max="${DB.disponible(i.producto.idProducto)}" required>
                        <button type="submit" class="btn-mini" title="Actualizar cantidad">&#8635;</button>
                    </form>
                    <span class="cart-stock">máx. ${DB.disponible(i.producto.idProducto)}</span>
                </td>
                <td class="td-strong">${soles(i.subtotal)}</td>
                <td><button type="button" class="btn-link-danger" data-eliminar="${i.producto.idProducto}" title="Quitar del carrito">&#128465;&#65039;</button></td>
            </tr>`).join('')}</tbody></table></div>
        <aside class="cart-summary">
            <h3>Resumen del pedido</h3>
            <div class="summary-row"><span>Productos</span><strong>${items.length}</strong></div>
            <div class="summary-row"><span>Entrega</span><strong>Paita (delivery)</strong></div>
            <div class="summary-row summary-total"><span>Total</span><strong>${soles(totalCarrito())}</strong></div>
            <a href="checkout.html" class="btn btn-primary btn-block">Continuar al pago</a>
            <button type="button" class="btn btn-ghost-dark btn-block" id="btnVaciar">Vaciar carrito</button>
            <a href="productos.html" class="summary-back">Seguir comprando</a>
        </aside></div>`;
}
document.addEventListener('DOMContentLoaded', function () {
    const main = document.getElementById('carritoMain');
    renderCarrito();
    main.addEventListener('submit', function (e) {
        e.preventDefault();
        const f = e.target.closest('.qty-update-form'); if (!f) return;
        if (!actualizarCantidad(parseInt(f.dataset.id, 10), parseInt(f.querySelector('.qty-input').value, 10)))
            alert('Cantidad no válida o superior al stock.');
        renderCarrito();
    });
    main.addEventListener('click', function (e) {
        const el = e.target.closest('[data-eliminar]');
        if (el) { eliminarDelCarrito(parseInt(el.dataset.eliminar, 10)); renderCarrito(); }
        if (e.target.id === 'btnVaciar') { vaciarCarrito(); renderCarrito(); }
    });
});
