// Utilidades compartidas: carrito (localStorage), formato, menú y animaciones
const FALLBACK_IMG = 'img/sin-imagen.svg';
const PLACEHOLDER = 'https://placehold.co/600x400/fef3c7/b45309?text=DIGIVARY';

function soles(n) { return 'S/ ' + Number(n).toFixed(2); }
function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function leer(clave, def) {
    try { const v = JSON.parse(localStorage.getItem(clave)); return v == null ? def : v; } catch (e) { return def; }
}
function guardar(clave, v) { try { localStorage.setItem(clave, JSON.stringify(v)); } catch (e) {} }

// Carrito: [{idProducto, cantidad}]
function getCarrito() { return leer('digivary_carrito', []); }
function setCarrito(c) { guardar('digivary_carrito', c); actualizarContador(); }
function productoPorId(id) { return PRODUCTOS.find(p => p.idProducto === id); }
function itemsDetallados() {
    return getCarrito().map(i => {
        const p = productoPorId(i.idProducto);
        return p ? { producto: p, cantidad: i.cantidad, subtotal: p.precio * i.cantidad } : null;
    }).filter(Boolean);
}
function totalCarrito() { return itemsDetallados().reduce((s, i) => s + i.subtotal, 0); }
function agregarAlCarrito(id, cant) {
    const p = productoPorId(id); if (!p) return false;
    const c = getCarrito(); const it = c.find(i => i.idProducto === id);
    const nueva = (it ? it.cantidad : 0) + cant;
    if (cant < 1 || nueva > DB.disponible(id)) return false;
    if (it) it.cantidad = nueva; else c.push({ idProducto: id, cantidad: cant });
    setCarrito(c); return true;
}
function actualizarCantidad(id, cant) {
    const p = productoPorId(id); if (!p || cant < 1 || cant > DB.disponible(id)) return false;
    const c = getCarrito(); const it = c.find(i => i.idProducto === id);
    if (it) { it.cantidad = cant; setCarrito(c); } return true;
}
function eliminarDelCarrito(id) { setCarrito(getCarrito().filter(i => i.idProducto !== id)); }
function vaciarCarrito() { setCarrito([]); }

function actualizarContador() {
    const el = document.getElementById('cartCount'); if (!el) return;
    const n = getCarrito().reduce((s, i) => s + i.cantidad, 0);
    el.textContent = n; el.hidden = n === 0;
}

document.addEventListener('DOMContentLoaded', function () {
    actualizarContador();
    const t = document.getElementById('navToggle');
    if (t) t.addEventListener('click', () => document.getElementById('navMenu').classList.toggle('open'));
    const els = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
        const o = new IntersectionObserver(es => es.forEach(e => {
            if (e.isIntersecting) { e.target.classList.add('visible'); o.unobserve(e.target); }
        }), { threshold: 0.12 });
        els.forEach(e => o.observe(e));
    } else els.forEach(e => e.classList.add('visible'));
});
