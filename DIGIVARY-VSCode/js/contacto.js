document.addEventListener('DOMContentLoaded', function () {
    const $ = id => document.getElementById(id);
    const tabs = $('ftabs'), ok = $('okBox');
    const TIPOS = ['consulta', 'encargo', 'opinion'];
    let ultimoEnvio = 0;

    function ir(tipo) {
        if (TIPOS.indexOf(tipo) < 0) tipo = 'consulta';
        tabs.dataset.i = TIPOS.indexOf(tipo);
        tabs.querySelectorAll('.ftab').forEach(b => { const on = b.dataset.f === tipo; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
        document.querySelectorAll('.iform').forEach(f => f.classList.toggle('on', f.dataset.tipo === tipo));
        ok.hidden = true;
    }
    tabs.querySelectorAll('.ftab').forEach(b => b.addEventListener('click', () => ir(b.dataset.f)));
    ir((location.hash || '').slice(1) || new URLSearchParams(location.search).get('tipo'));

    // Fecha mínima de entrega: mañana (hora de Perú)
    const man = new Date(Date.now() + 86400000);
    $('e-fecha').min = man.toLocaleDateString('en-CA', { timeZone: DB.TZ });

    // Productos para opiniones
    PRODUCTOS.forEach(p => { const o = document.createElement('option'); o.value = p.nombre; o.textContent = p.nombre; $('o-prod').appendChild(o); });

    // Prefill con la sesión
    const ses = DB.sesion();
    if (ses) { ['c-nombre', 'e-nombre', 'o-nombre'].forEach(id => $(id).value = ses.nombre); ['c-email', 'e-email', 'o-email'].forEach(id => $(id).value = ses.email); }

    // Contadores de caracteres
    document.querySelectorAll('.count').forEach(c => {
        const t = $(c.dataset.for), max = t.maxLength;
        const up = () => { c.textContent = t.value.length + '/' + max; };
        t.addEventListener('input', up); up();
    });

    // Texto de estrellas
    const TXT = { 1: 'Malo', 2: 'Regular', 3: 'Bueno', 4: 'Muy bueno', 5: '¡Excelente!' };
    $('stars').addEventListener('change', e => { $('starTxt').textContent = TXT[e.target.value] || ''; });

    document.querySelectorAll('.iform input, .iform select, .iform textarea').forEach(i =>
        i.addEventListener('input', () => { const f = i.closest('.field'); if (f) f.classList.remove('bad'); }));

    function error(form, texto, campo) {
        form.querySelector('.ferr').textContent = texto;
        form.querySelectorAll('.field').forEach(f => f.classList.remove('bad'));
        if (campo) { const f = campo.closest('.field'); if (f) f.classList.add('bad'); campo.focus(); }
        const card = document.querySelector('.fpanel-card'); card.classList.remove('card-shake'); void card.offsetWidth; card.classList.add('card-shake');
    }

    function validar(form, tipo) {
        const g = n => form.elements[n];
        const v = n => (g(n) ? g(n).value.trim() : '');
        if (tipo === 'opinion' && !form.querySelector('input[name=valoracion]:checked')) return ['Elige una valoración de 1 a 5 estrellas.', null];
        if (v('nombre').length < 3) return ['Escribe tu nombre completo.', g('nombre')];
        if ((tipo === 'consulta' || v('email')) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return ['Escribe un correo válido.', g('email')];
        if (tipo === 'consulta') {
            if (v('telefono') && !/^[0-9+ ]{6,15}$/.test(v('telefono'))) return ['Teléfono no válido (solo números, espacios y +).', g('telefono')];
            if (!v('asunto')) return ['Elige un asunto.', g('asunto')];
            if (v('mensaje').length < 10) return ['Cuéntanos un poco más (mínimo 10 caracteres).', g('mensaje')];
        }
        if (tipo === 'encargo') {
            if (!/^[0-9+ ]{6,15}$/.test(v('telefono'))) return ['Escribe un teléfono válido para coordinar.', g('telefono')];
            if (!v('tipo')) return ['Elige qué necesitas.', g('tipo')];
            const c = Number(v('cantidad')); if (!Number.isInteger(c) || c < 1) return ['Indica una cantidad válida.', g('cantidad')];
            if (!v('fechaEntrega')) return ['Elige la fecha de entrega.', g('fechaEntrega')];
            if (v('fechaEntrega') < $('e-fecha').min) return ['La fecha debe ser desde mañana en adelante.', g('fechaEntrega')];
            if (v('mensaje').length < 10) return ['Describe tu pedido (mínimo 10 caracteres).', g('mensaje')];
        }
        if (tipo === 'opinion') {
            if (!form.querySelector('input[name=valoracion]:checked')) return ['Elige una valoración de 1 a 5 estrellas.', null];
            if (v('mensaje').length < 5) return ['Escribe tu comentario.', g('mensaje')];
        }
        return null;
    }

    document.querySelectorAll('.iform').forEach(function (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            const tipo = form.dataset.tipo, btn = form.querySelector('.fsubmit');
            form.querySelector('.ferr').textContent = '';
            if (form.elements.web.value) return; // honeypot: un robot lo llenó
            const bad = validar(form, tipo); if (bad) return error(form, bad[0], bad[1]);
            if (Date.now() - ultimoEnvio < 5000) return error(form, 'Espera unos segundos antes de enviar otro mensaje.', null);
            const v = n => (form.elements[n] ? form.elements[n].value.trim() : '');
            const m = { tipo: tipo, nombre: v('nombre'), email: v('email'), telefono: v('telefono'), mensaje: v('mensaje'), cuenta: ses ? ses.email : null };
            if (tipo === 'consulta') m.asunto = v('asunto');
            if (tipo === 'encargo') { m.asunto = v('tipo'); m.detalle = { cantidad: Number(v('cantidad')), fechaEntrega: v('fechaEntrega'), entrega: v('entrega') }; }
            if (tipo === 'opinion') { m.asunto = v('asunto') || 'General'; m.valoracion = form.querySelector('input[name=valoracion]:checked').value; }
            btn.classList.add('cargando');
            setTimeout(function () {
                const r = DB.mensajeAgregar(m);
                btn.classList.remove('cargando');
                if (!r) return error(form, 'No se pudo guardar tu mensaje. Inténtalo otra vez.', null);
                ultimoEnvio = Date.now();
                mostrarOk(tipo, r, m);
                form.reset(); $('starTxt').textContent = 'Toca las estrellas';
                document.querySelectorAll('.count').forEach(c => c.textContent = '0/' + $(c.dataset.for).maxLength);
            }, 600);
        });
    });

    function mostrarOk(tipo, r, m) {
        document.querySelectorAll('.iform').forEach(f => f.classList.remove('on'));
        const T = {
            consulta: ['¡Consulta enviada!', 'Gracias, ' + m.nombre.split(' ')[0] + '. Te responderemos en horario de atención (' + DB.textoHorario() + ').'],
            encargo:  ['¡Solicitud recibida!', 'Revisaremos tu pedido por encargo y te contactaremos para confirmar precio y disponibilidad.'],
            opinion:  ['¡Gracias por tu opinión!', 'Cada comentario nos ayuda a mejorar nuestro pan.']
        }[tipo];
        $('okTitulo').textContent = T[0]; $('okTexto').textContent = T[1];
        const num = String(DB.ajustes().whatsapp).replace(/\D/g, '');
        const txt = tipo === 'encargo' ? 'Hola DIGIVARY, acabo de enviar la solicitud de encargo #' + r.idMensaje + ' (' + m.asunto + ' para el ' + m.detalle.fechaEntrega + ').' : 'Hola DIGIVARY, acabo de enviar el mensaje #' + r.idMensaje + ' desde la web.';
        $('okWa').href = 'https://wa.me/' + num + '?text=' + encodeURIComponent(txt);
        $('okWa').hidden = tipo === 'opinion';
        ok.hidden = false; ok.dataset.tipo = tipo;
        ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    $('okOtro').addEventListener('click', () => ir(ok.dataset.tipo));
});
