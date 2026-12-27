// Dividir PDF a la medida: por rangos («1-10, 11-20, 25»), cada N páginas, o una por página.
// Cada parte sale con los cambios del editor (firmas, textos, sellos…). Si hay varias partes se descargan en un ZIP.
(function () {
    'use strict';
    if (!window.PascalCuenta || typeof window.splitPDFDocument !== 'function') return;
    const { hoja, aviso, esc, cerrar } = PascalCuenta.ui;
    const JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    const cargarZip = () => window.JSZip ? Promise.resolve() : new Promise((ok, mal) => {
        const s = document.createElement('script'); s.src = JSZIP; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar el compresor. Revisa tu conexión.')); document.head.appendChild(s);
    });

    // «1-10, 11-20, 25, 30-» → [[0..9],[10..19],[24],[29..n-1]] (índices desde 0). Devuelve { partes, error }.
    function leerRangos(texto, total) {
        const partes = [];
        for (const trozo of String(texto).split(/[,;\n]+/).map(x => x.trim()).filter(Boolean)) {
            const m = trozo.match(/^(\d+)\s*(?:-|a|hasta|–)?\s*(\d+)?$/i) || trozo.match(/^(\d+)\s*-\s*$/);
            if (!m) return { error: `No entiendo «${trozo}». Escribe rangos como 1-10, 11-20 o 25.` };
            const ini = +m[1], fin = trozo.includes('-') && !m[2] ? total : +(m[2] || m[1]);
            if (ini < 1 || fin < 1) return { error: 'Las páginas empiezan en 1.' };
            if (ini > total || fin > total) return { error: `El documento tiene ${total} páginas; revisa «${trozo}».` };
            if (fin < ini) return { error: `En «${trozo}» la página final es menor que la inicial.` };
            partes.push(Array.from({ length: fin - ini + 1 }, (_, k) => ini - 1 + k));
        }
        if (!partes.length) return { error: 'Escribe al menos un rango.' };
        return { partes };
    }
    const nombreRango = (p) => p.length === 1 ? `pag_${p[0] + 1}` : `pags_${p[0] + 1}-${p[p.length - 1] + 1}`;

    function abrir() {
        const total = pdfPages.length;
        if (!total) return showToast('Abre primero un PDF.', 'amber');
        const base = (document.getElementById('doc-title-display').textContent || 'Documento').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'Documento';
        const h = hoja(`<h2 class="pc-h" style="margin:0 0 4px">Dividir PDF</h2>
            <p class="pc-muted">El documento tiene <b>${total}</b> ${total === 1 ? 'página' : 'páginas'}. Elige cómo dividirlo.</p>
            <div style="display:grid;gap:8px;margin:10px 0">
                <label style="display:flex;gap:8px;align-items:flex-start;font-size:14px"><input type="radio" name="dv-modo" value="rangos" checked> <span><b>Por rangos</b><br><span class="pc-muted" style="font-size:12px">Cada rango sale como un PDF. Ejemplo: 1-10, 11-20, 25</span></span></label>
                <input data-rangos class="pc-campo" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid #E9E9E9;font:15px Inter,sans-serif" value="1-${Math.min(10, total)}" aria-label="Rangos de páginas" inputmode="text">
                <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="radio" name="dv-modo" value="cada"> <span><b>Cada</b> <input data-cada type="number" min="1" max="${total}" value="${Math.min(5, total)}" style="width:64px;padding:6px 8px;border-radius:10px;border:1px solid #E9E9E9;font:14px Inter,sans-serif" aria-label="Páginas por archivo"> páginas</span></label>
                <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="radio" name="dv-modo" value="una"> <span><b>Una página por archivo</b></span></label>
            </div>
            <div data-vista class="pc-muted" style="font-size:13px;min-height:20px"></div>
            <div data-msg></div>
            <button class="pc-btn" data-dividir style="width:100%;margin-top:10px">Dividir</button>`);
        const q = (s) => h.querySelector(s), msg = q('[data-msg]');
        const modo = () => h.querySelector('input[name="dv-modo"]:checked').value;
        const calcular = () => {
            if (modo() === 'una') return { partes: Array.from({ length: total }, (_, i) => [i]) };
            if (modo() === 'cada') {
                const n = Math.max(1, Math.min(total, parseInt(q('[data-cada]').value, 10) || 1));
                const partes = [];
                for (let i = 0; i < total; i += n) partes.push(Array.from({ length: Math.min(n, total - i) }, (_, k) => i + k));
                return { partes };
            }
            return leerRangos(q('[data-rangos]').value, total);
        };
        const vista = () => {
            const r = calcular();
            if (r.error) { q('[data-vista]').textContent = ''; aviso(msg, r.error); q('[data-dividir]').disabled = true; return; }
            aviso(msg, '');
            q('[data-dividir]').disabled = false;
            const muestra = r.partes.slice(0, 6).map(p => p.length === 1 ? `pág. ${p[0] + 1}` : `págs. ${p[0] + 1}–${p[p.length - 1] + 1}`).join(' · ');
            q('[data-vista]').textContent = `Se crearán ${r.partes.length} ${r.partes.length === 1 ? 'PDF' : 'PDF (en un ZIP)'}: ${muestra}${r.partes.length > 6 ? ' …' : ''}`;
            q('[data-dividir]').textContent = r.partes.length === 1 ? 'Crear el PDF' : `Crear ${r.partes.length} PDF`;
        };
        h.querySelectorAll('input').forEach(i => i.addEventListener('input', vista));
        q('[data-rangos]').addEventListener('focus', () => { h.querySelector('input[value="rangos"]').checked = true; vista(); });
        q('[data-cada]').addEventListener('focus', () => { h.querySelector('input[value="cada"]').checked = true; vista(); });
        vista();
        q('[data-dividir]').onclick = async () => {
            const r = calcular();
            if (r.error) return aviso(msg, r.error);
            const b = q('[data-dividir]'); b.disabled = true;
            try {
                if (r.partes.length === 1) {
                    b.textContent = 'Creando…';
                    downloadBlob(new Blob([await buildPDFBytes(r.partes[0])], { type: 'application/pdf' }), `${base}_${nombreRango(r.partes[0])}.pdf`);
                } else {
                    await cargarZip();
                    const zip = new JSZip();
                    for (const [k, p] of r.partes.entries()) {
                        b.textContent = `Creando ${k + 1} de ${r.partes.length}…`;
                        zip.file(`${base}_${String(k + 1).padStart(2, '0')}_${nombreRango(p)}.pdf`, await buildPDFBytes(p));
                        await new Promise(res => setTimeout(res, 0));
                    }
                    b.textContent = 'Comprimiendo…';
                    downloadBlob(await zip.generateAsync({ type: 'blob' }), `${base}_dividido.zip`);
                }
                cerrar();
                showToast(r.partes.length === 1 ? 'PDF creado.' : `${r.partes.length} PDF creados en un ZIP.`, 'emerald');
            } catch (e) {
                aviso(msg, 'No se pudo dividir: ' + (e.message || e));
                b.disabled = false; vista();
            }
        };
    }
    window.splitPDFDocument = abrir;
    window.PascalDividir = { abrir, _leerRangos: leerRangos };
})();
