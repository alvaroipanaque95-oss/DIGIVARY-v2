document.addEventListener('DOMContentLoaded', function () {
    const card = document.getElementById('authCard');
    const head = card.querySelector('.auth-head');
    const TXT = {
        login:    ['Bienvenido de vuelta', 'Ingresa para ver tus pedidos y comprar más rápido.'],
        registro: ['Crea tu cuenta', 'Únete a DIGIVARY y pide tu pan recién horneado.']
    };
    const $ = id => document.getElementById(id);

    // Si ya hay sesión, no tiene sentido mostrar el login
    const ya = DB.sesion();
    if (ya) { location.replace(ya.rol === 'admin' ? 'admin.html' : 'index.html'); return; }

    function modo(m, anim) {
        if (card.dataset.modo === m) return;
        head.classList.add('swap');
        setTimeout(function () {
            $('authTitulo').textContent = TXT[m][0]; $('authSub').textContent = TXT[m][1];
            head.classList.remove('swap');
        }, anim === false ? 0 : 220);
        card.dataset.modo = m;
        $('tabLogin').classList.toggle('active', m === 'login');
        $('tabRegistro').classList.toggle('active', m === 'registro');
        $('tabLogin').setAttribute('aria-selected', m === 'login');
        $('tabRegistro').setAttribute('aria-selected', m === 'registro');
        // el panel oculto no debe recibir foco
        $('formLogin').inert = m !== 'login';
        $('formRegistro').inert = m !== 'registro';
        setTimeout(function () { $(m === 'login' ? 'loginEmail' : 'regNombre').focus({ preventScroll: true }); }, 300);
    }
    card.querySelectorAll('.auth-tab').forEach(b => b.addEventListener('click', () => modo(b.dataset.modo)));
    card.querySelectorAll('[data-ir]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); modo(a.dataset.ir); }));
    $('formRegistro').inert = true;
    if (new URLSearchParams(location.search).get('modo') === 'registro') modo('registro', false);

    // Mostrar / ocultar contraseña
    card.querySelectorAll('.eye').forEach(function (b) {
        b.addEventListener('click', function () {
            const i = $(b.dataset.eye); const ver = i.type === 'password';
            i.type = ver ? 'text' : 'password'; b.classList.toggle('on', ver);
            b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
        });
    });

    // Fuerza de la contraseña
    $('regPass').addEventListener('input', function () {
        const v = this.value; let n = 0;
        if (v.length >= 8) n++;
        if (/[a-z]/.test(v) && /[A-Z]/.test(v)) n++;
        if (/\d/.test(v)) n++;
        if (/[^A-Za-z0-9]/.test(v)) n++;
        $('fuerza').dataset.n = v ? Math.max(1, n) : 0;
    });

    function error(form, idMsg, texto, campo) {
        const m = $(idMsg); m.textContent = texto; m.classList.add('show');
        form.querySelectorAll('.afield').forEach(a => a.classList.remove('bad'));
        if (campo) { campo.closest('.afield').classList.add('bad'); campo.focus(); }
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    }
    function limpiar(form, idMsg) { $(idMsg).classList.remove('show'); form.querySelectorAll('.afield').forEach(a => a.classList.remove('bad')); }
    document.querySelectorAll('.afield input').forEach(i => i.addEventListener('input', () => i.closest('.afield').classList.remove('bad')));

    function exito(btn, usuario) {
        btn.classList.remove('cargando'); btn.classList.add('exito');
        setTimeout(function () { location.href = usuario.rol === 'admin' ? 'admin.html' : 'index.html'; }, 900);
    }

    $('formLogin').addEventListener('submit', async function (e) {
        e.preventDefault();
        const f = e.target, btn = $('btnLogin'); limpiar(f, 'msgLogin');
        if (!f.email.value.trim()) return error(f, 'msgLogin', 'Escribe tu correo.', f.email);
        if (!f.password.value)     return error(f, 'msgLogin', 'Escribe tu contraseña.', f.password);
        btn.classList.add('cargando');
        const t0 = Date.now();
        const r = await DB.iniciarSesion(f.email.value, f.password.value);
        const resta = Math.max(0, 500 - (Date.now() - t0)); // la animación de carga se alcanza a ver
        setTimeout(function () {
            if (!r.ok) { btn.classList.remove('cargando'); error(f, 'msgLogin', r.error, f.password); f.password.select(); return; }
            exito(btn, r.usuario);
        }, resta);
    });

    $('formRegistro').addEventListener('submit', async function (e) {
        e.preventDefault();
        const f = e.target, btn = $('btnRegistro'); limpiar(f, 'msgRegistro');
        if (f.nombre.value.trim().length < 2) return error(f, 'msgRegistro', 'Escribe tu nombre.', f.nombre);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) return error(f, 'msgRegistro', 'Escribe un correo válido.', f.email);
        if (f.password.value.length < 8) return error(f, 'msgRegistro', 'La contraseña debe tener al menos 8 caracteres.', f.password);
        if (f.password.value !== f.password2.value) return error(f, 'msgRegistro', 'Las contraseñas no coinciden.', f.password2);
        btn.classList.add('cargando');
        const t0 = Date.now();
        const r = await DB.registrar(f.nombre.value, f.email.value, f.password.value);
        setTimeout(function () {
            if (!r.ok) { btn.classList.remove('cargando'); error(f, 'msgRegistro', r.error, f.email); return; }
            exito(btn, r.usuario);
        }, Math.max(0, 600 - (Date.now() - t0)));
    });
});
