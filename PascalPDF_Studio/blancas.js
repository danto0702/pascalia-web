// Eliminar páginas en blanco: revisa cada página (texto del PDF, contenido agregado y la imagen de la página),
// muestra las que parecen vacías para confirmarlas y las quita de una vez. Sirve también para escaneos,
// donde una hoja en blanco trae manchas, sombras de los bordes o lo que se transparenta del reverso.
(function () {
    'use strict';
    if (!window.PascalCuenta || typeof SUITE_CATEGORIES === 'undefined') return;
    const { hoja, aviso, esc } = PascalCuenta.ui;
    // Fracción de puntos con tinta por debajo de la cual la página cuenta como en blanco
    const SENSIBILIDAD = {
        estricta: { tinta: 0.0005, claro: 235, etiqueta: 'Estricta: solo páginas totalmente vacías' },
        normal: { tinta: 0.003, claro: 215, etiqueta: 'Normal (recomendada)' },
        escaneo: { tinta: 0.012, claro: 190, etiqueta: 'Escaneos: tolera manchas, sombras y lo que se transparenta' }
    };
    const ANCHO = 220; // píxeles para analizar cada página (rápido y suficiente)

    // Imagen pequeña de la página en escala de grises
    async function lienzoDe(p) {
        const c = document.createElement('canvas');
        if (p.srcId && typeof docsAbiertos !== 'undefined' && docsAbiertos[p.srcId] && !p.raster) {
            const page = await docsAbiertos[p.srcId].getPage(p.srcIndex + 1);
            const vp0 = page.getViewport({ scale: 1 });
            const vp = page.getViewport({ scale: ANCHO / vp0.width });
            c.width = Math.round(vp.width); c.height = Math.round(vp.height);
            const cx = c.getContext('2d');
            cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
            await page.render({ canvasContext: cx, viewport: vp }).promise;
            page.cleanup();
            return c;
        }
        if (p.bgImage && !/^data:image\/svg/.test(p.bgImage)) {
            const img = await new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = mal; im.src = p.bgImage; });
            c.width = ANCHO; c.height = Math.round(ANCHO * img.naturalHeight / img.naturalWidth);
            const cx = c.getContext('2d');
            cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
            cx.drawImage(img, 0, 0, c.width, c.height);
            return c;
        }
        return null; // página creada en el editor, sin fondo
    }

    // Proporción de tinta, sin contar un margen del 4 % (sombras del escáner y perforaciones)
    function tinta(c, claro) {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        const mx = Math.round(c.width * 0.04), my = Math.round(c.height * 0.04);
        let oscuros = 0, total = 0;
        for (let y = my; y < c.height - my; y++) {
            for (let x = mx; x < c.width - mx; x++) {
                const i = (y * c.width + x) * 4;
                const gris = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
                total++;
                if (gris < claro) oscuros++;
            }
        }
        return total ? oscuros / total : 0;
    }

    async function analizar(nivel, alAvanzar) {
        const s = SENSIBILIDAD[nivel];
        const res = [];
        for (let i = 0; i < pdfPages.length; i++) {
            const p = pdfPages[i];
            alAvanzar(i);
            // Lo que el usuario agregó (firmas, textos, sellos…) nunca se considera en blanco
            if ((p.objects || []).length || p.drawing) continue;
            let c = null;
            try { c = await lienzoDe(p); } catch (e) { continue; }
            // Texto real del PDF (si ya se leyó): una página con texto no está en blanco
            const conTexto = (p.textItems || []).some(t => t.text && t.text.trim().length > 1 && !t.ocr);
            if (conTexto) continue;
            const t = c ? tinta(c, s.claro) : 0;
            if (!c || t <= s.tinta) res.push({ i, tinta: t, miniatura: c ? c.toDataURL('image/jpeg', 0.6) : null });
            await new Promise(r => setTimeout(r, 0));
        }
        return res;
    }

    function abrir() {
        if (!pdfPages.length) return showToast('Abre primero un PDF.', 'amber');
        let candidatas = [];
        const h = hoja(`<h2 class="pc-h" style="margin:0 0 4px">Eliminar páginas en blanco</h2>
            <p class="pc-muted">Buscamos las páginas vacías del documento. Revísalas antes de eliminarlas: desmarca las que quieras conservar.</p>
            <label style="display:block;font-size:13px;font-weight:600;margin:8px 0 4px" for="bl-nivel">Sensibilidad</label>
            <select id="bl-nivel" style="width:100%;padding:10px;border-radius:12px;border:1px solid #E9E9E9;font:14px Inter,sans-serif">
                ${Object.entries(SENSIBILIDAD).map(([k, v]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${esc(v.etiqueta)}</option>`).join('')}</select>
            <div data-msg></div>
            <div data-res style="margin:12px 0;max-height:46vh;overflow:auto"></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pc-btn pc-sec" data-buscar style="flex:1">Buscar de nuevo</button><button class="pc-btn" data-borrar style="flex:1" disabled>Eliminar</button></div>`);
        const q = (s) => h.querySelector(s), msg = q('[data-msg]');
        const marcadas = () => [...h.querySelectorAll('[data-pag]:checked')].map(x => +x.dataset.pag);
        const pintarBoton = () => { const n = marcadas().length; q('[data-borrar]').disabled = !n; q('[data-borrar]').textContent = n ? `Eliminar ${n} ${n === 1 ? 'página' : 'páginas'}` : 'Eliminar'; };
        async function buscar() {
            q('[data-borrar]').disabled = true;
            const total = pdfPages.length;
            const res = q('[data-res]');
            try {
                candidatas = await analizar(q('#bl-nivel').value, (i) => { res.innerHTML = `<p class="pc-muted">Revisando página ${i + 1} de ${total}…</p>`; });
            } catch (e) { aviso(msg, 'No se pudo revisar el documento: ' + (e.message || e)); return; }
            if (!candidatas.length) { res.innerHTML = '<p class="pc-muted">No encontramos páginas en blanco. Si tu documento es escaneado, prueba con la sensibilidad «Escaneos».</p>'; pintarBoton(); return; }
            if (candidatas.length >= total) aviso(msg, 'Todas las páginas parecen en blanco: revisa con cuidado. El documento debe conservar al menos una página.');
            else aviso(msg, '');
            res.innerHTML = `<p class="pc-muted" style="margin:0 0 8px">Encontramos ${candidatas.length} ${candidatas.length === 1 ? 'página' : 'páginas'} en blanco:</p>
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px">${candidatas.map(c => `
                <label style="display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;cursor:pointer">
                    ${c.miniatura ? `<img src="${c.miniatura}" alt="Página ${c.i + 1}" style="width:100%;border-radius:6px;box-shadow:0 0 0 1px #E9E9E9">` : `<div style="width:100%;aspect-ratio:.77;border-radius:6px;box-shadow:0 0 0 1px #E9E9E9;background:#fff"></div>`}
                    <span><input type="checkbox" data-pag="${c.i}" checked> Pág. ${c.i + 1}</span></label>`).join('')}</div>`;
            h.querySelectorAll('[data-pag]').forEach(x => x.onchange = pintarBoton);
            pintarBoton();
        }
        q('[data-buscar]').onclick = buscar;
        q('#bl-nivel').onchange = buscar;
        q('[data-borrar]').onclick = () => {
            let quitar = new Set(marcadas());
            if (quitar.size >= pdfPages.length) {
                // Se conserva la primera para que el documento no quede vacío
                quitar.delete(Math.min(...quitar));
                showToast('Se conservó una página: el documento debe tener al menos una.', 'amber');
            }
            const actual = pdfPages[currentPageIndex];
            pdfPages = pdfPages.filter((_, i) => !quitar.has(i));
            const k = pdfPages.indexOf(actual);
            currentPageIndex = k >= 0 ? k : Math.min(currentPageIndex, pdfPages.length - 1);
            if (window.selectObject) try { selectedObjectId = null; } catch (e) { /* nada */ }
            PascalCuenta.ui.cerrar();
            renderCurrentPage();
            if (window.renderThumbnails) renderThumbnails();
            showToast(`${quitar.size} ${quitar.size === 1 ? 'página eliminada' : 'páginas eliminadas'}. Puedes deshacer con Ctrl+Z.`, 'emerald');
        };
        buscar();
    }

    const t = SUITE_CATEGORIES.pages && SUITE_CATEGORIES.pages.tools;
    if (t) {
        const i = t.findIndex(x => /^Eliminar página/.test(x.label));
        t.splice(i >= 0 ? i + 1 : t.length, 0, { label: 'Eliminar páginas en blanco', icon: 'fa-file-circle-minus', action: () => abrir() });
    }
    window.PascalBlancas = { abrir, _analizar: analizar };
})();
