// Firma en equipo (Pascal Sign): todos los que tienen el enlace ven el documento y, en vivo, quién ya firmó.
// Cada firmante entra con su enlace propio (#e=<id>.<clave>&f=<firmante>), confirma su correo y firma en sus casillas.
// El documento y cada firma viajan cifrados (AES-256-GCM); la clave va solo en el enlace, después del «#».
(function () {
    'use strict';
    const API = window.PASCALPDF_API;
    const app = document.getElementById('app');
    const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const ACEPTACION = 'politica-1.3-equipo';
    const COLORES = ['#2563EB', '#DB2777', '#16A34A', '#EA580C', '#7C3AED', '#0891B2', '#CA8A04', '#DC2626', '#4F46E5', '#0D9488'];
    const color = (orden) => COLORES[(orden - 1) % COLORES.length];
    const POLL_MS = 4000;

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
    const hora = (iso) => iso ? new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
    const fechaLarga = (iso) => new Date(iso).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'America/Bogota' });
    const token = () => { try { return localStorage.getItem('pascalpdf-sesion'); } catch (e) { return null; } };

    async function api(accion, datos) {
        const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion, token: token(), ...datos }) });
        let j = {};
        try { j = await r.json(); } catch (e) { /* vacío */ }
        if (!r.ok || !j.ok) { const err = new Error(j.error || 'No se pudo conectar con el servicio. Revisa tu conexión.'); err.status = r.status; throw err; }
        return j;
    }
    const aviso = (el, msg, tipo = 'error') => { el.innerHTML = msg ? `<div class="msg ${tipo}">${esc(msg)}</div>` : ''; };
    function toast(t) {
        document.querySelectorAll('.toast').forEach(n => n.remove());
        const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t;
        document.body.appendChild(d); setTimeout(() => d.remove(), 4200);
    }
    async function conBoton(btn, fn) { const t = btn.textContent; btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; btn.textContent = t; } }
    const importarClave = (b64) => crypto.subtle.importKey('raw', unb64url(b64), 'AES-GCM', false, ['encrypt', 'decrypt']);
    async function descifrar(clave, paquete) { const p = new Uint8Array(paquete); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.subarray(0, 12) }, clave, p.subarray(12))); }
    async function cifrar(clave, bytes) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, bytes));
        const out = new Uint8Array(12 + ct.length); out.set(iv, 0); out.set(ct, 12); return out;
    }
    function descargar(bytes, nombre) {
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    // ------------------------------------------------------------------ estado de la página
    const frag = new URLSearchParams(location.hash.slice(1));
    const [id, claveB64] = (frag.get('e') || '').split('.');
    const yoId = frag.get('f'), tokenCreador = frag.get('t');
    let clave, info, bytes, firmas = {}, pdfjsDoc, sondeo = null;

    if (!API) return fatal('El servicio de firmas todavía no está activo.');
    if (!id || !claveB64) return fatal('El enlace está incompleto. Pide a quien te lo envió que lo copie de nuevo.');
    iniciar();

    function fatal(msg) { app.innerHTML = `<div class="card"><h1>No se puede continuar</h1><p class="msg error">${esc(msg)}</p></div>`; }

    async function iniciar() {
        try {
            clave = await importarClave(claveB64);
            info = await api('equipo_estado', { id, firmante: yoId });
            if (info.archivos_borrados) return fatal('Este documento ya no está disponible: sus archivos se borraron del servidor.');
            const a = await api('equipo_archivos', { id, original: true, firmas: info.firmantes.filter(f => f.firmado_en).map(f => f.id) });
            const r = await fetch(a.original);
            if (!r.ok) throw new Error('No se pudo descargar el documento.');
            try { bytes = await descifrar(clave, await r.arrayBuffer()); } catch (e) { return fatal('No se pudo abrir el documento: el enlace está incompleto o fue modificado.'); }
            if (hex(await crypto.subtle.digest('SHA-256', bytes)) !== info.documento_hash) return fatal('El documento no coincide con el original. No lo firmes y avisa a quien te lo envió.');
            await traerFirmas(a.firmas);
            await pintar();
            empezarSondeo();
        } catch (e) { fatal(e.message); }
    }

    // Firmas cifradas de los demás: { png, texto, nombre, cargo, fecha, metodo }
    async function traerFirmas(urls) {
        for (const [fid, url] of Object.entries(urls || {})) {
            if (firmas[fid]) continue;
            try {
                const r = await fetch(url);
                const d = JSON.parse(new TextDecoder().decode(await descifrar(clave, await r.arrayBuffer())));
                // La firma la escribió otra persona: solo se acepta una imagen PNG/JPEG en base64 y textos planos
                if (d.png && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d.png)) d.png = null;
                ['nombre', 'cargo', 'texto', 'texto_firma', 'correo', 'metodo'].forEach(k => { if (d[k] != null) d[k] = String(d[k]).slice(0, 300); });
                firmas[fid] = d;
            } catch (e) { /* se reintenta en el siguiente sondeo */ }
        }
    }

    // ------------------------------------------------------------------ pantalla
    async function pintar() {
        const yo = info.firmantes.find(f => f.id === yoId);
        const firmados = info.firmantes.filter(f => f.firmado_en).length, total = info.firmantes.length;
        app.innerHTML = `
            <div class="tablero" id="tablero"></div>
            <div class="card">
                <h1>${esc(info.documento_nombre)}</h1>
                <p class="muted">${esc(info.creador_nombre)} pidió la firma de ${total} ${total === 1 ? 'persona' : 'personas'} · vence el ${new Date(info.vence_en).toLocaleDateString('es-CO')}</p>
                ${info.mensaje ? `<div class="quote">${esc(info.mensaje)}</div>` : ''}
                <div id="acciones"></div>
            </div>
            <div class="pages" id="pages"></div>
            <div id="zona-firma"></div>`;
        pintarTablero();
        pintarAcciones();
        pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        pdfjsDoc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
        const cont = document.getElementById('pages');
        const obs = new IntersectionObserver((ents) => ents.forEach(en => { if (en.isIntersecting) { obs.unobserve(en.target); dibujarPagina(en.target); } }), { rootMargin: '600px 0px' });
        for (let n = 1; n <= pdfjsDoc.numPages; n++) {
            const page = await pdfjsDoc.getPage(n);
            const vp = page.getViewport({ scale: 1 });
            const box = document.createElement('div');
            box.className = 'page'; box.dataset.n = n - 1;
            box.style.aspectRatio = `${vp.width} / ${vp.height}`;
            box.innerHTML = '<canvas></canvas>';
            cont.appendChild(box);
            obs.observe(box);
        }
        pintarCasillas();
        void firmados;
    }
    async function dibujarPagina(box) {
        const page = await pdfjsDoc.getPage(+box.dataset.n + 1);
        const vp0 = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: Math.min(2.5, (box.clientWidth * (window.devicePixelRatio || 1)) / vp0.width) });
        const c = box.querySelector('canvas');
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    }

    function pintarTablero() {
        const t = document.getElementById('tablero');
        if (!t) return;
        const firmados = info.firmantes.filter(f => f.firmado_en).length, total = info.firmantes.length;
        const estado = info.estado === 'completo' ? '<b style="color:var(--ok)">Completo: ya firmaron todos</b>' : info.estado === 'abierto' ? '<span class="en-vivo">En vivo</span>' : `<b style="color:var(--bad)">${info.estado === 'vencido' ? 'Vencido' : 'Cancelado'}</b>`;
        t.innerHTML = `<div style="display:flex;align-items:center;gap:10px"><b style="font:800 15px Montserrat,sans-serif">${firmados} de ${total} firmaron</b><span style="margin-left:auto">${estado}</span></div>
            <div class="progreso" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${firmados}"><i style="width:${total ? firmados / total * 100 : 0}%"></i></div>
            <ul class="personas">${info.firmantes.map(f => `<li data-f="${f.id}" class="${f.firmado_en ? 'ok' : ''} ${f.id === yoId ? 'yo' : ''}">
                <span class="punto" style="background:${color(f.orden)}"></span><span>${esc(f.nombre)}${f.cargo ? ` <span class="muted">· ${esc(f.cargo)}</span>` : ''}${f.id === yoId ? ' <b>(tú)</b>' : ''}</span>
                <span class="estado">${f.firmado_en ? '✓ ' + hora(f.firmado_en) : 'Pendiente'}</span></li>`).join('')}</ul>`;
    }

    function pintarCasillas() {
        document.querySelectorAll('.casilla').forEach(n => n.remove());
        info.firmantes.forEach(f => (f.campos || []).forEach(c => {
            const box = document.querySelector(`.page[data-n="${c.pagina}"]`);
            if (!box) return;
            const el = document.createElement('div');
            const fr = firmas[f.id];
            el.className = 'casilla' + (f.id === yoId ? ' mia' : '') + (f.firmado_en ? ' firmada' : '');
            el.style.cssText = `--c:${color(f.orden)};left:${c.x * 100}%;top:${c.y * 100}%;width:${c.w * 100}%;height:${c.h * 100}%`;
            el.innerHTML = fr
                ? `${fr.png ? `<img src="${esc(fr.png)}" alt="Firma de ${esc(f.nombre)}">` : `<span style="font:600 clamp(12px,3vw,26px) Caveat,cursive;color:#1d4ed8">${esc(fr.texto_firma || '')}</span>`}
                   <small>${esc(fr.nombre)}${fr.cargo ? ' · ' + esc(fr.cargo) : ''}</small>${fr.texto ? `<small>${esc(fr.texto)}</small>` : ''}`
                : `<span>${f.id === yoId ? 'Aquí va tu firma' : 'Firma de ' + esc(f.nombre)}</span>${f.cargo ? `<small>${esc(f.cargo)}</small>` : ''}`;
            box.appendChild(el);
        }));
    }

    function pintarAcciones() {
        const cont = document.getElementById('acciones');
        if (!cont) return;
        const yo = info.firmantes.find(f => f.id === yoId);
        const completo = info.estado === 'completo';
        const botones = [];
        if (yo && !yo.firmado_en && info.estado === 'abierto') botones.push('<button class="primary" id="b-firmar">Firmar ahora</button>');
        botones.push(`<button class="${completo ? 'primary' : 'ghost'}" id="b-descargar">${completo ? 'Descargar el documento firmado' : 'Descargar cómo va'}</button>`);
        if (tokenCreador && info.estado === 'abierto') botones.push('<button class="ghost" id="b-recordar">Recordar a quienes faltan</button>');
        cont.innerHTML = `<div class="row">${botones.join('')}</div>
            ${tokenCreador ? `<details style="margin-top:12px"><summary>Enlaces de cada persona</summary><div id="enlaces"></div><div class="row"><button class="danger" id="b-cancelar">Cancelar el documento</button></div></details>` : ''}
            <div id="msg-acc"></div>`;
        const msg = document.getElementById('msg-acc');
        const bf = document.getElementById('b-firmar');
        if (bf) bf.onclick = () => conBoton(bf, empezarFirma);
        const bd = document.getElementById('b-descargar');
        bd.onclick = () => conBoton(bd, async () => {
            try { bd.textContent = 'Preparando…'; descargar(await construirPdf(), info.documento_nombre.replace(/\.pdf$/i, '') + (completo ? '_firmado.pdf' : '_parcial.pdf')); }
            catch (e) { aviso(msg, e.message); }
        });
        const br = document.getElementById('b-recordar');
        if (br) br.onclick = () => conBoton(br, async () => {
            try { const r = await api('equipo_recordar', { id, token_creador: tokenCreador }); aviso(msg, `Enviamos el recordatorio a ${r.enviados} ${r.enviados === 1 ? 'persona' : 'personas'}.`, 'ok'); }
            catch (e) { aviso(msg, e.message); }
        });
        if (tokenCreador) {
            const base = `${location.origin}/PascalSign/equipo/#e=${id}.${claveB64}`;
            document.getElementById('enlaces').innerHTML = info.firmantes.map(f => {
                const url = `${base}&f=${f.id}`;
                const txt = `Hola, ${f.nombre}. Te envío «${info.documento_nombre}» para que lo firmes en Pascal Sign: ${url}`;
                return `<p style="margin:10px 0 4px"><span class="punto" style="display:inline-block;width:10px;height:10px;border-radius:9px;background:${color(f.orden)}"></span> <b>${esc(f.nombre)}</b> ${f.firmado_en ? '✓' : ''}</p>
                    <div class="row" style="margin-top:4px"><a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">WhatsApp</a><button class="ghost" data-copiar="${esc(url)}">Copiar enlace</button></div>`;
            }).join('');
            document.querySelectorAll('[data-copiar]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copiar); toast('Enlace copiado.'); } catch (e) { prompt('Copia el enlace:', b.dataset.copiar); } });
            document.getElementById('b-cancelar').onclick = async () => {
                if (!confirm('¿Cancelar el documento? Nadie más podrá firmarlo y se borrará del servidor.')) return;
                try { await api('equipo_cancelar', { id, token_creador: tokenCreador }); location.reload(); } catch (e) { aviso(msg, e.message); }
            };
        }
    }

    // ------------------------------------------------------------------ en vivo
    function empezarSondeo() {
        clearInterval(sondeo);
        sondeo = setInterval(actualizar, POLL_MS);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) actualizar(); });
    }
    let actualizando = false;
    async function actualizar() {
        if (actualizando || document.hidden) return;
        actualizando = true;
        try {
            const n = await api('equipo_estado', { id, firmante: yoId });
            const antes = new Set(info.firmantes.filter(f => f.firmado_en).map(f => f.id));
            const nuevos = n.firmantes.filter(f => f.firmado_en && !antes.has(f.id));
            const cambioEstado = n.estado !== info.estado;
            if (nuevos.length) {
                const a = await api('equipo_archivos', { id, firmas: nuevos.map(f => f.id) });
                await traerFirmas(a.firmas);
            }
            info = n;
            if (nuevos.length || cambioEstado) {
                pintarTablero(); pintarCasillas();
                if (!document.querySelector('#zona-firma .card')) pintarAcciones();
                nuevos.forEach(f => { const li = document.querySelector(`li[data-f="${f.id}"]`); if (li) li.classList.add('nuevo'); if (f.id !== yoId) toast(`${f.nombre} acaba de firmar.`); });
                if (n.estado === 'completo') toast('¡Ya firmaron todos! Puedes descargar el documento.');
            }
            if (n.estado !== 'abierto') clearInterval(sondeo);
        } catch (e) { /* sin conexión: se reintenta */ } finally { actualizando = false; }
    }

    // ------------------------------------------------------------------ firmar
    async function empezarFirma() {
        const msg = document.getElementById('msg-acc');
        if (!token() || !(window.PascalCuenta && (await PascalCuenta.cargar()))) {
            if (!window.PascalCuenta || !(await PascalCuenta.entrar('Para firmar entra o crea tu cuenta gratis de Pascal Sign. Firmar no tiene costo.'))) return;
        }
        let r;
        try { r = await api('equipo_codigo', { id, firmante: yoId }); } catch (e) { return aviso(msg, e.message); }
        const zona = document.getElementById('zona-firma');
        zona.innerHTML = `<div class="card" id="c-codigo"><h2>Confirma tu correo</h2><p class="muted">Enviamos un código de 6 dígitos a <b>${esc(r.correo)}</b>.</p>
            <input type="text" inputmode="numeric" maxlength="6" class="code" id="codigo" autocomplete="one-time-code" aria-label="Código de 6 dígitos">
            <div class="row"><button class="primary" id="b-codigo">Confirmar</button></div><div id="msg-codigo"></div></div>`;
        zona.scrollIntoView({ behavior: 'smooth' });
        document.getElementById('codigo').focus();
        const b = document.getElementById('b-codigo');
        b.onclick = () => conBoton(b, async () => {
            try {
                const v = await api('equipo_verificar', { id, firmante: yoId, codigo: document.getElementById('codigo').value.trim() });
                formularioFirma(v);
            } catch (e) { aviso(document.getElementById('msg-codigo'), e.message); }
        });
    }

    function formularioFirma(v) {
        const yo = info.firmantes.find(f => f.id === yoId);
        const zona = document.getElementById('zona-firma');
        zona.innerHTML = `<div class="card"><h2>Tu firma</h2>
            <div class="tabs" role="tablist"><button role="tab" aria-selected="true" data-tab="draw">Dibujar</button><button role="tab" aria-selected="false" data-tab="type">Escribir</button><button role="tab" aria-selected="false" data-tab="img">Imagen</button></div>
            <div id="t-draw" class="pad"><canvas id="pad" width="700" height="220"></canvas><button class="clear" id="limpiar" type="button">Limpiar</button></div>
            <div id="t-type" class="hidden"><input type="text" id="escrita" value="${esc(yo.nombre)}" aria-label="Tu firma escrita"><div class="typed" id="vista">${esc(yo.nombre)}</div></div>
            <div id="t-img" class="hidden"><label class="upload"><img id="img-vista" alt="" class="hidden"><span id="img-texto"><b>Sube una foto o imagen de tu firma</b><br><span class="muted">El fondo se quita solo.</span></span><input type="file" id="img-firma" accept="image/png,image/jpeg,image/webp"></label></div>
            <p style="margin-top:14px"><label for="nombre" class="muted">Tu nombre completo</label><input type="text" id="nombre" autocomplete="name" value="${esc(yo.nombre)}"></p>
            <p><label for="cargo" class="muted">Cargo (opcional)</label><input type="text" id="cargo" maxlength="120" value="${esc(yo.cargo || '')}"></p>
            <p><label for="texto" class="muted">Texto junto a tu firma (opcional): por ejemplo «Aprobado», «Revisado» o una observación</label><textarea id="texto" rows="2" maxlength="300"></textarea></p>
            <label class="check"><input type="checkbox" id="acepto"><span>Acepto firmar electrónicamente este documento (Ley 527 de 1999 y Decreto 2364 de 2012). Mi firma se guarda cifrada para que las demás personas del documento la vean, y se borra del servidor cuando vence el documento. Acepto la <a href="/PascalPDF_Studio/politica/" target="_blank" rel="noopener">política de datos</a> y los <a href="/PascalPDF_Studio/terminos/" target="_blank" rel="noopener">términos</a>.</span></label>
            <div class="row"><button class="primary" id="b-ok">Firmar el documento</button></div><div id="msg-firma"></div></div>`;
        let modo = 'draw', tinta = false, imagenFirma = null;
        zona.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
            modo = b.dataset.tab;
            zona.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
            ['draw', 'type', 'img'].forEach(t => document.getElementById('t-' + t).classList.toggle('hidden', modo !== t));
        });
        const escrita = document.getElementById('escrita');
        escrita.oninput = () => { document.getElementById('vista').textContent = escrita.value; };
        document.getElementById('img-firma').onchange = async (ev) => {
            const file = ev.target.files[0]; imagenFirma = null;
            if (!file) return;
            try {
                const r = PascalLimpiaFirma.limpiar(await PascalLimpiaFirma.leer(file));
                if (!r) return aviso(document.getElementById('msg-firma'), 'No se encontró una firma en la imagen. Prueba con otra foto.');
                imagenFirma = r.src;
                const vi = document.getElementById('img-vista'); vi.src = imagenFirma; vi.classList.remove('hidden');
            } catch (e) { aviso(document.getElementById('msg-firma'), e.message); }
        };
        const pad = document.getElementById('pad'), ctx = pad.getContext('2d');
        ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        let dib = false;
        const pos = (e) => { const r = pad.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return [(t.clientX - r.left) * pad.width / r.width, (t.clientY - r.top) * pad.height / r.height]; };
        pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); dib = tinta = true; ctx.beginPath(); ctx.moveTo(...pos(e)); });
        pad.addEventListener('pointermove', (e) => { if (!dib) return; ctx.lineTo(...pos(e)); ctx.stroke(); });
        pad.addEventListener('pointerup', () => { dib = false; });
        pad.style.touchAction = 'none';
        document.getElementById('limpiar').onclick = () => { ctx.clearRect(0, 0, pad.width, pad.height); tinta = false; };
        zona.scrollIntoView({ behavior: 'smooth' });

        const b = document.getElementById('b-ok');
        b.onclick = () => conBoton(b, async () => {
            const msg = document.getElementById('msg-firma');
            aviso(msg, '');
            const nombre = document.getElementById('nombre').value.trim();
            if (!nombre) return aviso(msg, 'Escribe tu nombre completo.');
            if (modo === 'draw' && !tinta) return aviso(msg, 'Dibuja tu firma en el recuadro.');
            if (modo === 'type' && !escrita.value.trim()) return aviso(msg, 'Escribe tu firma.');
            if (modo === 'img' && !imagenFirma) return aviso(msg, 'Sube la imagen de tu firma.');
            if (!document.getElementById('acepto').checked) return aviso(msg, 'Para firmar debes aceptar la declaración.');
            try {
                b.textContent = 'Firmando…';
                const firmaId = crypto.randomUUID();
                const datos = {
                    nombre, cargo: document.getElementById('cargo').value.trim(), texto: document.getElementById('texto').value.trim(),
                    metodo: modo === 'draw' ? 'dibujada' : modo === 'img' ? 'imagen' : 'escrita',
                    png: modo === 'draw' ? recortar(pad) : modo === 'img' ? imagenFirma : null,
                    texto_firma: modo === 'type' ? escrita.value.trim() : null,
                    fecha_dispositivo: new Date().toISOString(), correo: v.correo, verificado_en: v.verificado_en, firma_id: firmaId
                };
                const plano = new TextEncoder().encode(JSON.stringify(datos));
                const firmaHash = hex(await crypto.subtle.digest('SHA-256', plano));
                const r = await api('equipo_firmar', { id, firmante: yoId, sesion: v.sesion, firma_hash: firmaHash, firma_id: firmaId, aceptacion_version: ACEPTACION });
                const up = await fetch(r.subida, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, body: await cifrar(clave, plano) });
                if (!up.ok) throw new Error('No se pudo subir tu firma. Intenta de nuevo.');
                await api('equipo_confirmar', { id, firmante: yoId, sesion: v.sesion });
                firmas[yoId] = datos;
                zona.innerHTML = '';
                toast('¡Listo! Tu firma quedó en el documento.');
                await actualizar();
                info.firmantes.forEach(f => { if (f.id === yoId && !f.firmado_en) f.firmado_en = new Date().toISOString(); });
                pintarTablero(); pintarCasillas(); pintarAcciones();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } catch (e) { aviso(msg, e.message); }
        });
    }

    function recortar(canvas) {
        const { width, height } = canvas;
        const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
        let x0 = width, y0 = height, x1 = -1, y1 = -1;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const o = document.createElement('canvas');
        o.width = Math.max(1, x1 - x0 + 12); o.height = Math.max(1, y1 - y0 + 12);
        o.getContext('2d').drawImage(canvas, x0 - 6, y0 - 6, o.width, o.height, 0, 0, o.width, o.height);
        return o.toDataURL('image/png');
    }
    const toWinAnsi = (t) => String(t || '').replace(/[—–]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/[^\n\x20-\x7E\xA0-\xFF]/g, '');

    // ------------------------------------------------------------------ PDF con todas las firmas + hoja de evidencia
    async function construirPdf() {
        const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
        const doc = await PDFDocument.load(bytes);
        const helv = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
        const script = await doc.embedFont(StandardFonts.TimesRomanItalic), mono = await doc.embedFont(StandardFonts.Courier);
        const pages = doc.getPages();
        const ajustar = (t, font, size, w) => { let s = size; while (s > 4 && font.widthOfTextAtSize(t, s) > w) s -= 0.5; return s; };
        for (const f of info.firmantes) {
            const fr = firmas[f.id];
            if (!f.firmado_en || !fr) continue;
            const img = fr.png ? await (fr.png.startsWith('data:image/jpeg') ? doc.embedJpg(fr.png) : doc.embedPng(fr.png)) : null;
            const lineas = [toWinAnsi(fr.nombre + (fr.cargo ? ' · ' + fr.cargo : '')), ...(fr.texto ? [toWinAnsi(fr.texto)] : []),
                toWinAnsi('Firmado electrónicamente · ' + new Date(f.firmado_en).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' }))];
            for (const c of f.campos || []) {
                const page = pages[c.pagina];
                if (!page) continue;
                const box = page.getCropBox(), rot = page.getRotation().angle % 360, sw = rot === 90 || rot === 270;
                const W = sw ? box.height : box.width, H = sw ? box.width : box.height;
                const pt = (vx, vyTop) => { const x = vx, y = H - vyTop; if (rot === 90) return { x: box.x + box.width - y, y: box.y + x }; if (rot === 180) return { x: box.x + box.width - x, y: box.y + box.height - y }; if (rot === 270) return { x: box.x + y, y: box.y + box.height - x }; return { x: box.x + x, y: box.y + y }; };
                const x = c.x * W, y = c.y * H, w = c.w * W, h = c.h * H;
                const sub = Math.max(4.5, Math.min(7, h * 0.11));
                const areaH = Math.max(h * 0.4, h - sub * 1.35 * lineas.length - 2);
                if (img) {
                    const k = Math.min(w / img.width, areaH / img.height), iw = img.width * k, ih = img.height * k;
                    const p = pt(x + (w - iw) / 2, y + (areaH - ih) / 2 + ih);
                    page.drawImage(img, { x: p.x, y: p.y, width: iw, height: ih, rotate: degrees(rot) });
                } else {
                    const t = toWinAnsi(fr.texto_firma);
                    const size = ajustar(t, script, Math.min(areaH * 0.8, 34), w);
                    const p = pt(x + (w - script.widthOfTextAtSize(t, size)) / 2, y + areaH * 0.5 + size * 0.35);
                    page.drawText(t, { x: p.x, y: p.y, size, font: script, color: rgb(0.11, 0.3, 0.85), rotate: degrees(rot) });
                }
                lineas.forEach((l, i) => {
                    const font = i === 0 ? bold : helv;
                    const s = ajustar(l, font, sub, w);
                    const p = pt(x + (w - font.widthOfTextAtSize(l, s)) / 2, y + areaH + sub * 1.3 * (i + 1));
                    page.drawText(l, { x: p.x, y: p.y, size: s, font, color: rgb(0.25, 0.25, 0.3), rotate: degrees(rot) });
                });
            }
        }
        // Hoja de evidencia
        const ink = rgb(0.12, 0.12, 0.12), muted = rgb(0.36, 0.36, 0.36);
        let page = doc.addPage([612, 792]), yy = 740;
        const nueva = () => { page = doc.addPage([612, 792]); yy = 740; };
        const linea = (t, size, font, color, x = 56) => { page.drawText(toWinAnsi(t), { x, y: yy, size, font, color }); };
        const parrafo = (t, size, font, color) => {
            let l = '';
            toWinAnsi(t).split(' ').forEach(wd => { if (font.widthOfTextAtSize(l + ' ' + wd, size) > 500 && l) { linea(l, size, font, color); yy -= size * 1.4; l = wd; } else l = l ? l + ' ' + wd : wd; });
            if (l) { linea(l, size, font, color); yy -= size * 1.4; }
        };
        const fila = (k, v, font = helv, size = 9) => { linea(k, 9, bold, ink); page.drawText(toWinAnsi(v), { x: 200, y: yy, size, font, color: ink }); yy -= 15; };
        page.drawRectangle({ x: 56, y: 762, width: 500, height: 4, color: rgb(1, 0.76, 0.03) });
        linea('Hoja de evidencia de firma electrónica en equipo', 17, bold, ink); yy -= 22;
        parrafo('Generada por Pascal Sign de PascalIA (pascalia.lat). Firma electrónica en los términos de la Ley 527 de 1999 y el Decreto 2364 de 2012. No es firma digital certificada.', 9, helv, muted);
        yy -= 8;
        fila('Documento', info.documento_nombre);
        fila('Identificador', id, mono, 8);
        fila('Creado por', `${info.creador_nombre} · ${fechaLarga(info.creada_en)}`);
        fila('Estado', info.estado === 'completo' ? `Completo · ${fechaLarga(info.completado_en)}` : `${info.firmantes.filter(f => f.firmado_en).length} de ${info.firmantes.length} firmas (copia parcial)`);
        linea('Huella SHA-256 del documento original', 9, bold, ink); yy -= 13;
        linea(info.documento_hash, 7.5, mono, muted); yy -= 22;
        linea('Firmantes', 12, bold, ink); yy -= 18;
        for (const f of info.firmantes) {
            if (yy < 140) nueva();
            const fr = firmas[f.id];
            linea(`${f.orden}. ${f.nombre}${f.cargo ? ' · ' + f.cargo : ''}`, 10, bold, ink); yy -= 15;
            if (f.firmado_en && fr) {
                fila('Correo verificado', fr.correo || '');
                fila('Firmó el', fechaLarga(f.firmado_en) + ' (hora del servidor)');
                fila('Método', fr.metodo || '');
                if (fr.texto) fila('Texto agregado', fr.texto.slice(0, 90));
                fila('Id. de la firma', f.firma_id || '', mono, 7.5);
            } else { fila('Estado', 'Pendiente de firma'); }
            yy -= 6;
        }
        if (yy < 90) nueva();
        parrafo('Cómo comprobar: calcula la huella SHA-256 del documento que se envió para firmar y compárala con la de esta hoja. Cada firmante confirmó su correo con un código de un solo uso enviado por el servidor de PascalIA, que registró la fecha y hora de cada firma.', 8, helv, muted);
        doc.setTitle(info.documento_nombre);
        doc.setProducer('Pascal Sign · PascalIA');
        return doc.save();
    }
})();
