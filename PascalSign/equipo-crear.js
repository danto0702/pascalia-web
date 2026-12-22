// Firma en equipo: quien crea agrega a las personas, marca sus casillas en el PDF (se mueven y se ajustan de
// tamaño), cifra el documento en su dispositivo y comparte un enlace propio con cada persona.
(function () {
    'use strict';
    const A = window.PascalSignApp;
    if (!A || !window.PascalCuenta || !PascalCuenta.activa) return;
    const { hoja, cerrarHoja, toast, ocupado, esc, b64url } = A;
    const $ = (s) => document.querySelector(s);
    const COLORES = ['#2563EB', '#DB2777', '#16A34A', '#EA580C', '#7C3AED', '#0891B2', '#CA8A04', '#DC2626', '#4F46E5', '#0D9488'];
    const color = (i) => COLORES[i % COLORES.length];
    const CLAVE = 'pascalsign-equipos';
    const TIPOS = ['Acta', 'Informe', 'Contrato', 'Cuenta de cobro', 'Autorización', 'Certificado', 'Otro'];
    const MAX = 30;
    const lista = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch (e) { return []; } };
    const guardar = (l) => { try { localStorage.setItem(CLAVE, JSON.stringify(l.slice(0, 50))); } catch (e) { /* sin almacenamiento */ } };
    const base = (e) => `${location.origin}/PascalSign/equipo/#e=${e.id}.${e.key}`;

    const css = document.createElement('style');
    css.textContent = `
    .eq-casilla{position:absolute;border:2px solid var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);border-radius:8px;display:flex;align-items:center;justify-content:center;text-align:center;font:600 11px/1.2 Inter,sans-serif;color:#1F1F1F;touch-action:none;user-select:none;-webkit-user-select:none;cursor:move;z-index:4;padding:2px;overflow:hidden}
    .eq-casilla .eq-x{position:absolute;top:-1px;right:-1px;width:24px;height:24px;border:0;border-radius:0 6px 0 8px;background:var(--c);color:#fff;font-size:15px;line-height:24px;padding:0;cursor:pointer}
    .eq-casilla .eq-asa{position:absolute;right:-1px;bottom:-1px;width:22px;height:22px;background:var(--c);border-radius:8px 0 6px 0;cursor:nwse-resize;touch-action:none}
    .eq-casilla .eq-asa::after{content:"";position:absolute;inset:6px;border-right:2px solid #fff;border-bottom:2px solid #fff}
    #eq-barra{position:fixed;left:12px;right:12px;top:calc(70px + env(safe-area-inset-top,0px));z-index:8;background:#fff;border-radius:18px;padding:12px 14px;box-shadow:0 12px 30px rgba(0,0,0,.18);font-size:14px;max-width:560px;margin:0 auto}
    #eq-barra .eq-chips{display:flex;gap:6px;overflow-x:auto;padding:8px 0 4px}
    #eq-barra .eq-chip{flex:none;border:2px solid var(--c);border-radius:999px;padding:6px 12px;font:600 13px Inter,sans-serif;background:#fff;color:#1F1F1F;cursor:pointer;white-space:nowrap}
    #eq-barra .eq-chip[aria-pressed=true]{background:var(--c);color:#fff}
    #eq-barra .eq-chip small{opacity:.8;font-weight:500}
    .eq-persona{display:grid;grid-template-columns:14px 1fr auto;gap:8px;align-items:start;padding:10px 0;border-bottom:1px solid var(--gray)}
    .eq-persona .punto{width:14px;height:14px;border-radius:99px;margin-top:14px}
    .eq-persona .campos{display:grid;gap:6px}
    .eq-persona .quitar{width:36px;height:36px;border-radius:99px;color:var(--muted);font-size:20px;margin-top:6px}`;
    document.head.appendChild(css);

    let personas = [], actual = 0, marcando = false;

    async function empezar() {
        if (!A.doc) { window.__equipoPendiente = true; return A.abrirArchivo(); }
        if (!(await PascalCuenta.requiere(1, 'La firma en equipo'))) return;
        if (!personas.length) personas = [{ nombre: '', correo: '', cargo: '', campos: [] }];
        hojaPersonas();
    }

    // 1. Personas que firman
    function hojaPersonas() {
        const h = hoja(`<h2>Firma en equipo</h2>
            <p class="muted">Agrega a cada persona que debe firmar. Después marcas sus casillas en el documento.</p>
            <div id="eq-lista"></div>
            <button class="btn btn-ghost btn-block" id="eq-mas" style="margin-top:10px">+ Agregar persona</button>
            <div class="fila-botones"><button class="btn btn-ghost" id="eq-cancelar">Cancelar</button><button class="btn btn-primary" id="eq-seguir">Marcar casillas</button></div>`);
        const pintar = () => {
            h.querySelector('#eq-lista').innerHTML = personas.map((p, i) => `<div class="eq-persona" data-i="${i}">
                <span class="punto" style="background:${color(i)}"></span>
                <div class="campos"><input class="campo" data-k="nombre" placeholder="Nombre completo" value="${esc(p.nombre)}" aria-label="Nombre de la persona ${i + 1}">
                <input class="campo" data-k="correo" type="email" placeholder="Correo" value="${esc(p.correo)}" aria-label="Correo de la persona ${i + 1}">
                <input class="campo" data-k="cargo" placeholder="Cargo (opcional)" value="${esc(p.cargo)}" aria-label="Cargo de la persona ${i + 1}"></div>
                <button class="quitar" data-quitar aria-label="Quitar a la persona ${i + 1}">×</button></div>`).join('');
            h.querySelectorAll('.eq-persona input').forEach(inp => inp.oninput = () => { personas[+inp.closest('.eq-persona').dataset.i][inp.dataset.k] = inp.value; });
            h.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { personas.splice(+b.closest('.eq-persona').dataset.i, 1); if (!personas.length) personas.push({ nombre: '', correo: '', cargo: '', campos: [] }); pintar(); });
        };
        pintar();
        h.querySelector('#eq-mas').onclick = () => {
            if (personas.length >= MAX) return toast(`Máximo ${MAX} personas por documento.`, true);
            personas.push({ nombre: '', correo: '', cargo: '', campos: [] }); pintar();
            const ins = h.querySelectorAll('[data-k=nombre]'); ins[ins.length - 1].focus();
        };
        h.querySelector('#eq-cancelar').onclick = () => { cerrarHoja(); salir(); };
        h.querySelector('#eq-seguir').onclick = () => {
            personas.forEach(p => { p.nombre = p.nombre.trim(); p.correo = p.correo.trim().toLowerCase(); p.cargo = p.cargo.trim(); });
            const mal = personas.findIndex(p => !p.nombre || !/^\S+@\S+\.\S+$/.test(p.correo));
            if (mal >= 0) return toast(`Revisa el nombre y el correo de la persona ${mal + 1}.`, true);
            const correos = personas.map(p => p.correo);
            if (new Set(correos).size !== correos.length) return toast('Hay correos repetidos.', true);
            cerrarHoja();
            actual = personas.findIndex(p => !p.campos.length); if (actual < 0) actual = 0;
            marcando = true; pintarCasillas(); barra();
            toast('Toca la página donde firma cada persona.');
        };
    }

    // 2. Casillas: tocar para poner; arrastrar para mover; asa para cambiar el tamaño
    function barra() {
        let b = $('#eq-barra');
        if (!marcando) { if (b) b.remove(); return; }
        if (!b) { b = document.createElement('div'); b.id = 'eq-barra'; document.body.appendChild(b); }
        const listas = personas.every(p => p.campos.length);
        b.innerHTML = `<span>Toca la página donde firma <b style="color:${color(actual)}">${esc(personas[actual].nombre)}</b>. Arrastra las casillas para moverlas o su esquina para cambiar el tamaño.</span>
            <div class="eq-chips">${personas.map((p, i) => `<button class="eq-chip" style="--c:${color(i)}" aria-pressed="${i === actual}" data-i="${i}">${esc(p.nombre.split(' ')[0])} <small>${p.campos.length ? '✓' + (p.campos.length > 1 ? p.campos.length : '') : '·'}</small></button>`).join('')}</div>
            <div class="fila-botones" style="margin:8px 0 0"><button class="btn btn-ghost" data-atras>Personas</button><button class="btn btn-primary" data-seguir ${listas ? '' : 'disabled'}>${listas ? 'Continuar' : `Faltan ${personas.filter(p => !p.campos.length).length}`}</button></div>`;
        b.querySelectorAll('.eq-chip').forEach(c => c.onclick = () => { actual = +c.dataset.i; barra(); });
        b.querySelector('[data-atras]').onclick = () => { marcando = false; barra(); hojaPersonas(); };
        b.querySelector('[data-seguir]').onclick = () => { marcando = false; barra(); hojaCrear(); };
    }

    function pintarCasillas() {
        document.querySelectorAll('.eq-casilla').forEach(n => n.remove());
        if (!marcando) return;
        personas.forEach((p, pi) => p.campos.forEach((c, ci) => {
            const box = document.querySelector(`.pagina[data-n="${c.pagina}"]`);
            if (!box) return;
            const el = document.createElement('div');
            el.className = 'eq-casilla';
            el.style.cssText = `--c:${color(pi)};left:${c.x * 100}%;top:${c.y * 100}%;width:${c.w * 100}%;height:${c.h * 100}%`;
            el.innerHTML = `<span>${esc(p.nombre)}${p.cargo ? `<br><small style="font-weight:500">${esc(p.cargo)}</small>` : ''}</span><button class="eq-x" aria-label="Quitar casilla">×</button><span class="eq-asa" aria-hidden="true"></span>`;
            el.querySelector('.eq-x').onpointerdown = (e) => e.stopPropagation();
            el.querySelector('.eq-x').onclick = (e) => { e.stopPropagation(); p.campos.splice(ci, 1); pintarCasillas(); barra(); };
            const arrastrar = (e, redimensionar) => {
                e.preventDefault(); e.stopPropagation();
                const r = box.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, c0 = { ...c };
                el.setPointerCapture(e.pointerId);
                const mover = (ev) => {
                    const dx = (ev.clientX - x0) / r.width, dy = (ev.clientY - y0) / r.height;
                    if (redimensionar) { c.w = Math.max(0.08, Math.min(1 - c.x, c0.w + dx)); c.h = Math.max(0.03, Math.min(1 - c.y, c0.h + dy)); }
                    else { c.x = Math.max(0, Math.min(1 - c.w, c0.x + dx)); c.y = Math.max(0, Math.min(1 - c.h, c0.y + dy)); }
                    Object.assign(el.style, { left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%' });
                };
                const fin = () => { el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', fin); el.removeEventListener('pointercancel', fin); };
                el.addEventListener('pointermove', mover); el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
            };
            el.addEventListener('pointerdown', (e) => arrastrar(e, !!e.target.closest('.eq-asa')));
            el.addEventListener('click', (e) => e.stopPropagation());
            box.appendChild(el);
        }));
    }

    $('#paginas').addEventListener('click', (e) => {
        if (!marcando || e.target.closest('.eq-casilla, .colocada, .casilla-req')) return;
        const box = e.target.closest('.pagina');
        if (!box) return;
        e.stopPropagation();
        const r = box.getBoundingClientRect(), w = 0.34, h = 0.09;
        const x = Math.min(1 - w, Math.max(0, (e.clientX - r.left) / r.width - w / 2));
        const y = Math.min(1 - h, Math.max(0, (e.clientY - r.top) / r.height - h / 2));
        personas[actual].campos.push({ pagina: +box.dataset.n, x, y, w, h });
        // Pasa sola a la siguiente persona que aún no tiene casilla
        const sig = personas.findIndex((p, i) => i > actual && !p.campos.length);
        if (sig >= 0) actual = sig; else { const otra = personas.findIndex(p => !p.campos.length); if (otra >= 0) actual = otra; }
        pintarCasillas(); barra();
    }, true);

    // 3. Crear: cifrar, registrar y subir
    function hojaCrear() {
        const c = PascalCuenta.cuenta;
        const h = hoja(`<h2>Crear el documento de equipo</h2>
            <p class="muted">El documento se cifra en tu dispositivo: PascalIA no puede leerlo. Cada persona recibe su propio enlace; todos verán en vivo quién ya firmó. Vence en 15 días.</p>
            <label class="lbl" for="eq-tn">Tu nombre</label><input class="campo" id="eq-tn" autocomplete="name" value="${esc((c && c.nombre) || '')}">
            <label class="lbl" for="eq-tipo">Tipo de documento</label><select class="campo" id="eq-tipo">${TIPOS.map(t => `<option>${t}</option>`).join('')}</select>
            <label class="lbl" for="eq-msg">Mensaje para todos (opcional)</label><textarea class="campo" id="eq-msg" rows="2" maxlength="500"></textarea>
            <label class="check"><input type="checkbox" id="eq-decl"> Declaro que tengo una razón legítima para pedir estas firmas y compartir los correos de estas personas, y acepto los <a href="/PascalPDF_Studio/terminos/" target="_blank" rel="noopener">términos</a> y la <a href="/PascalPDF_Studio/politica/" target="_blank" rel="noopener">política de datos</a>.</label>
            <div class="fila-botones"><button class="btn btn-ghost" id="eq-volver">Casillas</button><button class="btn btn-primary" id="eq-crear">Crear y obtener enlaces</button></div>`);
        h.querySelector('#eq-volver').onclick = () => { cerrarHoja(); marcando = true; pintarCasillas(); barra(); };
        h.querySelector('#eq-crear').onclick = async () => {
            const nombre = h.querySelector('#eq-tn').value.trim();
            if (!nombre) return toast('Escribe tu nombre.', true);
            if (!h.querySelector('#eq-decl').checked) return toast('Marca la declaración para continuar.', true);
            ocupado('Cifrando y subiendo el documento…');
            try {
                const d = A.doc;
                const clave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
                const iv = crypto.getRandomValues(new Uint8Array(12));
                const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, d.bytes));
                const paquete = new Uint8Array(12 + ct.length); paquete.set(iv, 0); paquete.set(ct, 12);
                const r = await PascalCuenta.api('equipo_crear', {
                    creador_nombre: nombre, documento_nombre: d.nombre, documento_hash: d.hash, documento_tipo: h.querySelector('#eq-tipo').value,
                    mensaje: h.querySelector('#eq-msg').value.trim(), firmantes: personas.map(p => ({ nombre: p.nombre, correo: p.correo, cargo: p.cargo, campos: p.campos }))
                });
                const up = await fetch(r.subida, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, body: paquete });
                if (!up.ok) throw new Error('No se pudo subir el documento cifrado. Intenta de nuevo.');
                const eq = { id: r.id, key: b64url(await crypto.subtle.exportKey('raw', clave)), token: r.token_creador, documento: d.nombre, creada: new Date().toISOString(), vence: r.vence_en,
                    firmantes: r.firmantes.map(f => ({ id: f.id, nombre: f.nombre })) };
                guardar([eq, ...lista()]);
                personas = []; salir();
                hojaEnlaces(eq);
            } catch (e) { toast(e.message, true); } finally { ocupado(null); }
        };
    }

    // 4. Enlaces para cada persona + tablero en vivo
    function hojaEnlaces(eq) {
        const tablero = `${base(eq)}&t=${eq.token}`;
        const h = hoja(`<h2>Documento creado</h2>
            <p class="muted">Envía a cada persona su enlace. Cada enlace es personal: así sabemos quién firma.</p>
            ${eq.firmantes.map((f, i) => {
                const url = `${base(eq)}&f=${f.id}`, txt = `Hola, ${f.nombre}. Te envío «${eq.documento}» para que lo firmes en Pascal Sign: ${url}`;
                return `<p style="margin:12px 0 4px"><span style="display:inline-block;width:10px;height:10px;border-radius:9px;background:${color(i)}"></span> <b>${esc(f.nombre)}</b></p>
                <div class="fila-botones" style="margin-top:4px"><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">WhatsApp</a><button class="btn btn-ghost" data-copiar="${esc(url)}">Copiar</button>${navigator.share ? `<button class="btn btn-ghost" data-compartir="${esc(txt)}">Compartir</button>` : ''}</div>`;
            }).join('')}
            <p class="muted" style="margin-top:16px">Tu tablero en vivo (no lo compartas: desde ahí recuerdas a quienes faltan o cancelas). También queda en «Mis solicitudes de firma».</p>
            <div class="fila-botones" style="margin-top:6px"><a class="btn btn-primary" href="${esc(tablero)}" target="_blank" rel="noopener">Abrir el tablero en vivo</a></div>
            <div class="fila-botones"><button class="btn btn-dark" id="eq-listo">Listo</button></div>`);
        h.querySelectorAll('[data-copiar]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copiar); toast('Enlace copiado.'); } catch (e) { prompt('Copia el enlace:', b.dataset.copiar); } });
        h.querySelectorAll('[data-compartir]').forEach(b => b.onclick = () => navigator.share({ text: b.dataset.compartir }).catch(() => {}));
        h.querySelector('#eq-listo').onclick = cerrarHoja;
    }

    function salir() { marcando = false; pintarCasillas(); barra(); }

    window.PascalEquipo = {
        empezar,
        listaHtml() {
            const l = lista();
            if (!l.length) return '';
            return `<h2 style="margin-top:18px">Documentos de equipo</h2>` + l.map(e => `<a class="solicitud" href="${esc(base(e) + '&t=' + e.token)}" target="_blank" rel="noopener"><b>${esc(e.documento)}</b><small>${e.firmantes.length} personas · ${new Date(e.creada).toLocaleDateString('es-CO')} · ver en vivo</small></a>`).join('');
        }
    };
})();
