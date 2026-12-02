function renderCatalogo() {
    const cat = parseInt(new URLSearchParams(location.search).get('categoria'), 10);
    const sel = [1, 2, 3].includes(cat) ? cat : null;
    document.querySelectorAll('#pills .pill').forEach(a =>
        a.classList.toggle('active', (a.dataset.cat === '' && sel === null) || a.dataset.cat === String(sel)));

    // Se puede comprar a cualquier hora; fuera de horario solo se avisa que el stock no se renueva.
    const estado = DB.estadoTienda();
    const aviso = document.getElementById('avisoHorario');
    aviso.innerHTML = estado.abierto ? '' : `<div class="alert alert-closed"><strong>Fuera del horario de atención.</strong>
        Puedes dejar tu pedido ahora; el stock se renueva ${esc(estado.proxima)}.<br>Horario: ${esc(DB.textoHorario())}</div>`;

    const lista = PRODUCTOS.map(p => Object.assign({}, p, { stock: DB.disponible(p.idProducto) }))
        .filter(p => p.stock > 0 && (sel === null || p.idCategoria === sel));
    document.getElementById('resultados').innerHTML = lista.length
        ? `Mostrando <strong>${lista.length}</strong> producto(s) disponible(s) el día de hoy.`
        : 'Sin resultados para esta categoría.';

    const grid = document.getElementById('productosGrid');
    if (!lista.length) {
        grid.innerHTML = `<div class="empty-state"><span class="big">&#129747;</span>
            Ahora mismo no hay productos en esta categoría.<br>
            Prueba con <a href="productos.html">«Todos»</a> o vuelve más tarde: el stock se renueva en horario de atención (${esc(DB.textoHorario())})</div>`;
        return;
    }
    grid.innerHTML = lista.map(p => {
        const badge = p.stock <= 5 ? '<span class="stock-badge stock-low">¡Últimas unidades!</span>'
            : p.stock <= 15 ? `<span class="stock-badge stock-mid">Quedan ${p.stock} unid.</span>`
            : '<span class="stock-badge">Disponible</span>';
        return `<article class="product-card">
            <div class="product-image-wrapper">
                <span class="chip">${esc(p.nombreCategoria)}</span>
                <img src="${esc(p.imagenUrl || PLACEHOLDER)}" alt="${esc(p.nombre)}" class="product-image"
                     onerror="this.onerror=null; this.src='${FALLBACK_IMG}';">
            </div>
            <div class="product-info">
                <h3 class="product-title">${esc(p.nombre)}</h3>
                <p class="product-desc">${esc(p.descripcion || DB.DESC_DEFECTO)}</p>
                <div class="product-price"><small>Precio</small>${soles(p.precio)}</div>
                <div class="product-footer">${badge}</div>
                <form class="add-to-cart-form" data-id="${p.idProducto}">
                    <label class="qty-label" for="cantidad-${p.idProducto}">Cantidad</label>
                    <div class="qty-row">
                        <input class="qty-input" type="number" id="cantidad-${p.idProducto}" value="1" min="1" max="${p.stock}" required>
                        <button type="submit" class="btn btn-primary btn-add">Agregar</button>
                    </div>
                </form>
            </div></article>`;
    }).join('');
}

document.addEventListener('DOMContentLoaded', function () {
    renderCatalogo();
    document.addEventListener('digivary:estado', renderCatalogo);

    document.getElementById('productosGrid').addEventListener('submit', function (e) {
        e.preventDefault();
        const alerta = document.getElementById('alerta');
        const f = e.target, id = parseInt(f.dataset.id, 10);
        const cant = parseInt(f.querySelector('.qty-input').value, 10);
        if (agregarAlCarrito(id, cant)) {
            alerta.innerHTML = '';
            const b = f.querySelector('.btn-add'); b.textContent = '¡Agregado!';
            setTimeout(() => b.textContent = 'Agregar', 1200);
        } else {
            alerta.innerHTML = '<div class="alert alert-error">No hay stock suficiente para esa cantidad.</div>';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
});
