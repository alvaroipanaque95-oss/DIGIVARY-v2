// UI compartida en todas las páginas de la tienda:
// acceso/sesión en el menú, estado de la tienda (abierta/cerrada), horario dinámico y globo de WhatsApp.
(function () {
    'use strict';
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function menuSesion() {
        const nav = document.getElementById('navMenu'); if (!nav) return;
        const cart = nav.querySelector('.nav-cart');
        const s = DB.sesion();
        const box = document.createElement('div');
        box.className = 'nav-auth';
        if (s) {
            const primero = esc(s.nombre.split(' ')[0]);
            box.innerHTML = (s.rol === 'admin'
                ? '<a href="admin.html" class="nav-chip nav-chip-admin">&#9881; Panel</a>'
                : '<span class="nav-hello">&#128100; ' + primero + '</span>') +
                '<button type="button" class="nav-chip nav-chip-out" id="btnSalir">Salir</button>';
        } else {
            box.innerHTML = '<a href="login.html" class="nav-chip nav-chip-in">Iniciar sesión</a>' +
                '<a href="login.html?modo=registro" class="nav-chip nav-chip-up">Crear cuenta</a>';
        }
        nav.insertBefore(box, cart || null);
        const out = document.getElementById('btnSalir');
        if (out) out.addEventListener('click', function () { DB.cerrarSesion(); location.href = 'index.html'; });
    }

    function horarioDinamico() {
        const h = DB.ajustes().horario;
        document.querySelectorAll('[data-horario-texto]').forEach(el => { el.textContent = DB.textoHorario(); });
        document.querySelectorAll('[data-horario-dias]').forEach(el => { el.textContent = DB.textoDias(h.dias); });
        document.querySelectorAll('[data-horario-horas]').forEach(el => { el.textContent = DB.fmtHora(h.apertura) + ' – ' + DB.fmtHora(h.cierre); });
    }

    let ultimo = null;
    function pintarEstado() {
        const e = DB.estadoTienda();
        let pill = document.getElementById('estadoTienda');
        if (!pill) {
            pill = document.createElement('div');
            pill.id = 'estadoTienda'; pill.className = 'estado-tienda'; pill.setAttribute('role', 'status');
            document.body.appendChild(pill);
        }
        pill.classList.toggle('abierto', e.abierto);
        pill.innerHTML = '<span class="dot"></span><span>' + (e.abierto
            ? 'Abierto ahora · cerramos a las ' + esc(e.cierra)
            : 'Cerrado · abrimos ' + esc(e.proxima)) + '</span>';
        if (ultimo !== null && ultimo !== e.abierto) {
            DB.renovarStockDiario();
            window.PRODUCTOS = DB.productos().filter(p => p.activo);
            document.dispatchEvent(new CustomEvent('digivary:estado', { detail: e }));
        }
        ultimo = e.abierto;
    }

    function whatsapp() {
        const num = String(DB.ajustes().whatsapp).replace(/\D/g, '');
        const msg = encodeURIComponent('Hola DIGIVARY, quisiera hacer una consulta sobre sus productos.');
        const a = document.createElement('a');
        a.className = 'wa-bubble';
        a.href = 'https://wa.me/' + num + '?text=' + msg;
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.setAttribute('aria-label', 'Escríbenos por WhatsApp');
        a.innerHTML =
            '<span class="wa-tip">¿Hablamos por WhatsApp?</span>' +
            '<span class="wa-btn"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">' +
            '<path fill="#fff" d="M16 4C9.4 4 4 9.1 4 15.4c0 2.3.7 4.4 2 6.2L4.6 27l5.6-1.6c1.7.9 3.7 1.4 5.8 1.4 6.6 0 12-5.1 12-11.4S22.6 4 16 4z"/>' +
            '<path fill="#25D366" d="M12.2 10.6c-.3-.6-.6-.6-.9-.6h-.7c-.3 0-.7.1-1 .5-.3.4-1.2 1.2-1.2 2.9s1.2 3.3 1.4 3.5c.2.2 2.4 3.8 5.9 5.2 2.9 1.1 3.5.9 4.1.8.6-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6-.1-.2-.4-.3-.8-.5s-2-1-2.3-1.1c-.3-.1-.6-.2-.8.2-.2.4-.9 1.1-1.1 1.4-.2.2-.4.3-.7.1-.4-.2-1.5-.6-2.8-1.7-1-.9-1.7-2-1.9-2.4-.2-.4 0-.6.2-.7.2-.2.4-.4.5-.6.2-.2.2-.4.4-.6.1-.2.1-.5 0-.6-.1-.2-.8-2-1.1-2.7z"/></svg></span>';
        document.body.appendChild(a);
    }

    document.addEventListener('DOMContentLoaded', function () {
        menuSesion();
        horarioDinamico();
        pintarEstado();
        whatsapp();
        setInterval(pintarEstado, 30000);
        window.addEventListener('storage', function (ev) {
            if (ev.key && ev.key.indexOf('digivary_db_') === 0) horarioDinamico();
        });
    });
})();
