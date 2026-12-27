// Modo lector: al entrar, PascalPDF es primero un visor de PDF (páginas seguidas, zoom, buscar página,
// descargar e imprimir). El botón «Editar» abre el editor con el mismo documento; desde el editor,
// «Lector» vuelve. El documento se carga una sola vez (el editor lo lee en segundo plano).
(function () {
    'use strict';
    if (typeof window.importPDFFile !== 'function') return;
    const css = document.createElement('style');
    css.textContent = `
    #lector{position:fixed;left:0;top:0;width:100vw;height:100vh;height:100dvh;overflow:hidden;z-index:60;background:#2B2A27;display:flex;flex-direction:column;font-family:Inter,system-ui,sans-serif;color:#F4F4F5}
    #lector[hidden]{display:none}
    .lc-barra{display:flex;align-items:center;gap:8px;max-width:100vw;box-sizing:border-box;padding:8px 12px;padding-top:calc(8px + env(safe-area-inset-top,0px));background:#1F1F1F;box-shadow:0 1px 0 #3f3f46;flex-wrap:wrap}
    .lc-marca{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 180px}
    .lc-marca img{width:32px;height:32px;border-radius:9px;flex:none}
    .lc-marca b{font:800 15px Montserrat,Inter,sans-serif;white-space:nowrap}
    .lc-marca span{display:block;font-size:12px;color:#A1A1AA;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:42vw}
    .lc-grupo{display:flex;align-items:center;gap:4px;background:#27272A;border-radius:999px;padding:3px}
    .lc-btn{border:0;background:transparent;color:#F4F4F5;min-width:38px;height:38px;border-radius:999px;font:600 14px Inter,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 10px;text-decoration:none}
    .lc-btn:hover{background:#3F3F46}
    .lc-btn:focus-visible{outline:2px solid #FFC107;outline-offset:2px}
    .lc-editar{background:#FFC107;color:#1F1F1F;font:700 14px Montserrat,Inter,sans-serif;padding:0 18px;height:42px}
    .lc-editar:hover{background:#FFB300}
    .lc-pag{font:600 13px Inter,sans-serif;color:#E4E4E7;display:flex;align-items:center;gap:4px;padding:0 6px}
    .lc-pag input{width:46px;height:30px;border-radius:8px;border:1px solid #52525B;background:#18181B;color:#fff;text-align:center;font:600 13px Inter,sans-serif}
    .lc-zoom{font:600 12px Inter,sans-serif;min-width:44px;text-align:center;color:#E4E4E7}
    .lc-hoja{flex:1;overflow:auto;padding:20px 12px 90px;display:flex;flex-direction:column;align-items:center;gap:16px;-webkit-overflow-scrolling:touch}
    .lc-hoja:focus{outline:none}
    .lc-pagina{position:relative;background:#fff;box-shadow:0 14px 34px -18px rgba(0,0,0,.7);border-radius:2px;flex:none}
    .lc-pagina canvas,.lc-pagina img{display:block;width:100%;height:100%}
    .lc-num{position:absolute;right:0;bottom:-18px;font-size:11px;color:#A1A1AA}
    .lc-vacio{margin:auto;text-align:center;max-width:420px;padding:24px}
    .lc-vacio img{width:84px;height:84px;border-radius:22px;margin-bottom:14px}
    .lc-vacio h1{font:800 24px/1.2 Montserrat,Inter,sans-serif;margin:0 0 8px}
    .lc-vacio p{color:#A1A1AA;margin:0 0 18px;font-size:15px;line-height:1.5}
    .lc-vacio .fila{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
    .lc-flotante{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:61;box-shadow:0 14px 30px -10px rgba(0,0,0,.6)}
    @media(max-width:640px){.lc-ocultar-movil{display:none!important}.lc-barra .lc-editar{display:none}}
    @media(min-width:641px){.lc-flotante{display:none}}
    #toast-container,#busy-veil{z-index:70!important}
    body.lc-leyendo>header,body.lc-leyendo>#full-suite-ribbon,body.lc-leyendo>#contextual-toolbar,body.lc-leyendo>div.flex-1,body.lc-leyendo>#mobile-bottom-dock,body.lc-leyendo #floating-pagination-bar{display:none!important}
    .lc-salir{position:fixed;top:calc(64px + env(safe-area-inset-top,0px));right:14px;z-index:35}`;
    document.head.appendChild(css);

    const ico = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const L = document.createElement('div');
    L.id = 'lector';
    L.setAttribute('role', 'region');
    L.setAttribute('aria-label', 'Lector de PDF');
    L.innerHTML = `
        <div class="lc-barra">
            <div class="lc-marca"><img src="/PascalPDF_Studio/img/logo-192.png" alt="" width="32" height="32"><div><b>PascalPDF</b><span data-nombre>Lector de PDF</span></div></div>
            <div class="lc-grupo" data-con-doc>
                <button class="lc-btn" data-ant aria-label="Página anterior">${ico('<path d="M15 18l-6-6 6-6"/>')}</button>
                <span class="lc-pag"><input data-ir inputmode="numeric" aria-label="Ir a la página"> <span data-total>/ 0</span></span>
                <button class="lc-btn" data-sig aria-label="Página siguiente">${ico('<path d="M9 18l6-6-6-6"/>')}</button>
            </div>
            <div class="lc-grupo lc-ocultar-movil" data-con-doc>
                <button class="lc-btn" data-menos aria-label="Alejar">${ico('<path d="M5 12h14"/>')}</button>
                <span class="lc-zoom" data-zoom>100 %</span>
                <button class="lc-btn" data-mas aria-label="Acercar">${ico('<path d="M12 5v14M5 12h14"/>')}</button>
                <button class="lc-btn" data-ajustar title="Ajustar al ancho">Ajustar</button>
            </div>
            <div class="lc-grupo">
                <label class="lc-btn" for="pdf-upload-input" title="Abrir otro PDF">${ico('<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>')}<span class="lc-ocultar-movil">Abrir</span></label>
                <button class="lc-btn" data-con-doc data-descargar title="Descargar el PDF">${ico('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>')}<span class="lc-ocultar-movil">Descargar</span></button>
                <button class="lc-btn lc-ocultar-movil" data-con-doc data-imprimir title="Imprimir">${ico('<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/>')}</button>
            </div>
            <button class="lc-btn lc-editar" data-editar>${ico('<path d="M4 20h4L19 9l-4-4L4 16z"/>')} Editar</button>
        </div>
        <div class="lc-hoja" data-hoja tabindex="0"></div>
        <button class="lc-btn lc-editar lc-flotante" data-editar>${ico('<path d="M4 20h4L19 9l-4-4L4 16z"/>')} Editar este PDF</button>`;
    document.body.appendChild(L);

    const q = (s) => L.querySelector(s);
    const hoja = q('[data-hoja]');
    let zoom = 1, ajuste = true, enEditor = false, original = null, obs = null;

    function vacio() {
        hoja.innerHTML = `<div class="lc-vacio"><img src="/PascalPDF_Studio/img/logo-192.png" alt="" width="84" height="84">
            <h1>Lee tus PDF</h1><p>Abre un documento para leerlo. Cuando quieras firmarlo, corregirlo o agregarle algo, toca «Editar».</p>
            <div class="fila"><label class="lc-btn lc-editar" for="pdf-upload-input">Abrir un PDF</label>
            <button class="lc-btn" data-ir-editor style="box-shadow:inset 0 0 0 1px #52525B;height:42px;padding:0 18px">Ir al editor</button></div></div>`;
        hoja.querySelector('[data-ir-editor]').onclick = editar;
        L.querySelectorAll('[data-con-doc]').forEach(e => e.style.display = 'none');
        q('[data-nombre]').textContent = 'Lector de PDF';
        L.querySelectorAll('[data-editar]').forEach(b => b.style.display = '');
        L.querySelector('.lc-flotante').style.display = 'none';
    }

    // Ancho de la página en pantalla
    const anchoBase = () => Math.min(hoja.clientWidth - 24, 900);
    const anchoDe = () => Math.round(anchoBase() * (ajuste ? 1 : zoom));

    async function dibujar(caja) {
        const p = pdfPages[+caja.dataset.i];
        if (!p || caja.dataset.listo) return;
        caja.dataset.listo = '1';
        const w = caja.clientWidth, dpr = Math.min(2.5, window.devicePixelRatio || 1);
        try {
            if (p.srcId && typeof docsAbiertos !== 'undefined' && docsAbiertos[p.srcId] && !p.raster) {
                const page = await docsAbiertos[p.srcId].getPage(p.srcIndex + 1);
                const vp0 = page.getViewport({ scale: 1 });
                const vp = page.getViewport({ scale: (w * dpr) / vp0.width, rotation: ((page.rotate || 0) + (p.rotation || 0)) % 360 });
                const c = document.createElement('canvas');
                c.width = Math.round(vp.width); c.height = Math.round(vp.height);
                await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
                caja.prepend(c);
            } else if (p.bgImage && !/^data:image\/svg/.test(p.bgImage)) {
                const img = new Image(); img.alt = ''; img.src = p.bgImage; caja.prepend(img);
            }
        } catch (e) { caja.dataset.listo = ''; }
    }

    function pintar() {
        if (!pdfPages.length || !original) return vacio();
        L.querySelectorAll('[data-con-doc]').forEach(e => e.style.display = '');
        L.querySelector('.lc-flotante').style.display = '';
        q('[data-nombre]').textContent = document.getElementById('doc-title-display').textContent || 'Documento.pdf';
        q('[data-total]').textContent = '/ ' + pdfPages.length;
        q('[data-zoom]').textContent = ajuste ? 'Ancho' : Math.round(zoom * 100) + ' %';
        const actual = paginaVisible();
        if (obs) obs.disconnect();
        obs = new IntersectionObserver((ents) => ents.forEach(en => { if (en.isIntersecting) dibujar(en.target); }), { root: hoja, rootMargin: '800px 0px' });
        const w = anchoDe();
        hoja.innerHTML = '';
        pdfPages.forEach((p, i) => {
            const caja = document.createElement('div');
            caja.className = 'lc-pagina'; caja.dataset.i = i;
            const giro = (p.rotation || 0) % 180 !== 0;
            const prop = (p.pdfH && p.pdfW) ? p.pdfH / p.pdfW : (pageHeight(p) / PAGE_W);
            caja.style.width = w + 'px';
            caja.style.height = Math.round(w * (giro ? 1 / prop : prop)) + 'px';
            caja.innerHTML = `<span class="lc-num">${i + 1}</span>`;
            hoja.appendChild(caja);
            obs.observe(caja);
        });
        irA(actual, false);
    }

    function paginaVisible() {
        const cajas = [...hoja.querySelectorAll('.lc-pagina')];
        const t = hoja.scrollTop + hoja.clientHeight * 0.3;
        let n = 0;
        cajas.forEach((c, i) => { if (c.offsetTop <= t) n = i; });
        return n;
    }
    function irA(n, suave = true) {
        const c = hoja.querySelectorAll('.lc-pagina')[Math.max(0, Math.min(pdfPages.length - 1, n))];
        if (c) hoja.scrollTo({ top: c.offsetTop - 12, behavior: suave ? 'smooth' : 'auto' });
        q('[data-ir]').value = Math.max(1, Math.min(pdfPages.length, n + 1));
    }
    hoja.addEventListener('scroll', () => { if (document.activeElement !== q('[data-ir]')) q('[data-ir]').value = paginaVisible() + 1; }, { passive: true });
    q('[data-ant]').onclick = () => irA(paginaVisible() - 1);
    q('[data-sig]').onclick = () => irA(paginaVisible() + 1);
    q('[data-ir]').onchange = (e) => irA((parseInt(e.target.value, 10) || 1) - 1);
    const fijarZoom = (z) => { ajuste = false; zoom = Math.max(0.4, Math.min(3, z)); pintar(); };
    q('[data-menos]').onclick = () => fijarZoom((ajuste ? 1 : zoom) - 0.15);
    q('[data-mas]').onclick = () => fijarZoom((ajuste ? 1 : zoom) + 0.15);
    q('[data-ajustar]').onclick = () => { ajuste = true; pintar(); };
    let rz; window.addEventListener('resize', () => { if (L.hidden || !ajuste) return; clearTimeout(rz); rz = setTimeout(pintar, 200); });
    L.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); irA(paginaVisible() + 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); irA(paginaVisible() - 1); }
    });

    // Descargar e imprimir el documento tal como se abrió (sin pasar por el editor)
    const bytesOriginal = () => {
        const s = original && pdfSources.find(x => x.id === original);
        return s ? s.bytes : null;
    };
    q('[data-descargar]').onclick = () => {
        const b = bytesOriginal();
        if (!b) return exportAndDownloadPDF();
        downloadBlob(new Blob([b], { type: 'application/pdf' }), q('[data-nombre]').textContent);
    };
    q('[data-imprimir]').onclick = () => {
        const b = bytesOriginal();
        if (!b) return;
        const url = URL.createObjectURL(new Blob([b], { type: 'application/pdf' }));
        const f = document.createElement('iframe');
        f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
        f.src = url;
        f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.open(url); } };
        document.body.appendChild(f);
        setTimeout(() => { f.remove(); URL.revokeObjectURL(url); }, 120000);
    };

    // ---- Entrar al editor y volver
    const volver = document.createElement('button');
    volver.className = 'hdr-btn lc-salir px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold border border-zinc-700 flex items-center gap-1.5';
    volver.innerHTML = ico('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>') + '<span class="hidden sm:inline">Lector</span>';
    volver.setAttribute('aria-label', 'Lector');
    volver.title = 'Ver el documento en el lector';
    volver.hidden = true;
    volver.onclick = () => mostrar();
    const abrirHdr = document.querySelector('header label[for="pdf-upload-input"]');
    if (abrirHdr) { volver.classList.remove('lc-salir'); abrirHdr.parentNode.insertBefore(volver, abrirHdr); }
    else document.body.appendChild(volver);

    function editar() {
        enEditor = true;
        L.hidden = true;
        document.body.classList.remove('lc-leyendo');
        volver.hidden = false;
        document.documentElement.style.overflow = '';
        try { renderCurrentPage(); if (window.renderThumbnails) renderThumbnails(); } catch (e) { /* nada */ }
        if (pendienteTutorial) { pendienteTutorial = false; setTimeout(() => tutorial0 && tutorial0(false), 400); }
    }
    function mostrar() {
        L.hidden = false;
        document.body.classList.add('lc-leyendo');
        document.documentElement.style.overflow = 'hidden';
        volver.hidden = true;
        pintar();
        hoja.focus({ preventScroll: true });
    }
    L.querySelectorAll('[data-editar]').forEach(b => b.onclick = () => {
        // En el editor se abre en la página que se estaba leyendo
        const n = paginaVisible();
        if (pdfPages[n]) { currentPageIndex = n; }
        editar();
    });

    // Al abrir un documento desde fuera del editor (inicio, «Abrir» del lector, sistema o Compartir), se lee primero
    const importar0 = window.importPDFFile;
    window.importPDFFile = async function (file, append) {
        const r = await importar0.apply(this, arguments);
        if (!append) {
            const ultimo = pdfSources[pdfSources.length - 1];
            original = ultimo ? ultimo.id : null;
            if (!enEditor || !L.hidden) { ajuste = true; mostrar(); irA(0, false); }
        }
        return r;
    };

    // El tutorial del editor espera a que la persona entre al editor
    const tutorial0 = window.PascalTutorialApp;
    let pendienteTutorial = false;
    if (tutorial0) window.PascalTutorialApp = (forzar) => {
        if (!L.hidden && !forzar) { pendienteTutorial = true; return; }
        if (!L.hidden) editar();
        return tutorial0(forzar);
    };

    // Inicio: el lector, vacío hasta que se abra un documento
    vacio();
    document.body.classList.add('lc-leyendo');
    document.documentElement.style.overflow = 'hidden';
    window.PascalLector = { mostrar, editar };
})();
