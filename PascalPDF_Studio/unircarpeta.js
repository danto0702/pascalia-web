// Unir PDF de una carpeta: se elige una carpeta y se unen todos sus PDF, incluidos los de las subcarpetas,
// en el orden de las carpetas y los nombres (1, 2, 10 en orden numérico). Opcionalmente incluye los Word
// (conversión exacta) y agrega marcadores por carpeta y archivo. Se descarga o se abre en el editor.
(function () {
    'use strict';
    if (!window.PascalCuenta || !window.PDFLib) return;
    const { hoja, aviso, esc } = PascalCuenta.ui;
    const orden = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
    const ruta = (f) => f.webkitRelativePath || f.name;
    const esPdf = (f) => /\.pdf$/i.test(f.name);
    const esWord = (f) => /\.docx?$/i.test(f.name) && !/^~\$/.test(f.name);
    const oculto = (r) => r.split('/').some(p => p.startsWith('.') || p === '__MACOSX');

    // Árbol de marcadores: carpeta → subcarpetas → archivos
    function escribirMarcadores(doc, entradas) {
        const { PDFName, PDFHexString, PDFNull, PDFNumber } = PDFLib;
        const ctx = doc.context, pages = doc.getPages();
        const raiz = { hijos: new Map(), archivos: [] };
        entradas.forEach(e => {
            const partes = e.ruta.split('/').slice(1, -1); // sin la carpeta índice ni el archivo
            let n = raiz;
            partes.forEach(p => { if (!n.hijos.has(p)) n.hijos.set(p, { titulo: p, hijos: new Map(), archivos: [], pagina: e.pagina }); n = n.hijos.get(p); });
            n.archivos.push({ titulo: e.ruta.split('/').pop().replace(/\.(pdf|docx?)$/i, ''), pagina: e.pagina });
        });
        const nodos = (n) => [...[...n.hijos.values()].map(h => ({ titulo: h.titulo, pagina: h.pagina, hijos: nodos(h) })), ...n.archivos.map(a => ({ ...a, hijos: [] }))]
            .sort((a, b) => a.pagina - b.pagina);
        const arbol = nodos(raiz);
        if (!arbol.length) return;
        const escribir = (lista, padre) => {
            const refs = lista.map(() => ctx.nextRef());
            lista.forEach((m, i) => {
                const d = { Title: PDFHexString.fromText(m.titulo), Parent: padre, Dest: [pages[m.pagina].ref, 'XYZ', PDFNull, PDFNull, PDFNull] };
                if (i > 0) d.Prev = refs[i - 1];
                if (i < refs.length - 1) d.Next = refs[i + 1];
                if (m.hijos.length) { const r = escribir(m.hijos, refs[i]); d.First = r[0]; d.Last = r[r.length - 1]; d.Count = PDFNumber.of(-m.hijos.length); }
                ctx.assign(refs[i], ctx.obj(d));
            });
            return refs;
        };
        const outline = ctx.nextRef();
        const r = escribir(arbol, outline);
        ctx.assign(outline, ctx.obj({ Type: 'Outlines', First: r[0], Last: r[r.length - 1], Count: PDFNumber.of(arbol.length) }));
        doc.catalog.set(PDFName.of('Outlines'), outline);
    }

    function abrir() {
        let archivos = [], carpeta = '', resultado = null;
        const hayConvertidor = !!(window.PASCAL_CONVERTIDOR && window.PascalWord);
        const h = hoja(`<h2 class="pc-h" style="margin:0 0 4px">Unir PDF de una carpeta</h2>
            <p class="pc-muted">Elige la carpeta índice: unimos todos sus PDF, también los de las subcarpetas, en el orden de carpetas y nombres.</p>
            <label class="pc-btn pc-sec" style="width:100%;box-sizing:border-box;margin:6px 0">Elegir carpeta<input type="file" data-carpeta webkitdirectory directory multiple hidden></label>
            <p class="pc-muted" data-cuantos style="margin:2px 0 8px">Ninguna carpeta elegida.</p>
            <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-bottom:6px"><input type="checkbox" data-marcadores checked> Agregar marcadores por carpeta y archivo</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-bottom:10px${hayConvertidor ? '' : ';opacity:.5'}"><input type="checkbox" data-word ${hayConvertidor ? '' : 'disabled'}> Incluir también los Word (se convierten a PDF con la conversión exacta)</label>
            <div data-msg></div>
            <ol data-lista style="padding-left:22px;margin:0 0 12px;max-height:260px;overflow:auto;font-size:13px"></ol>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pc-btn" data-unir style="flex:1" disabled>Unir y descargar</button><button class="pc-btn pc-sec" data-editor style="flex:1" disabled>Unir y abrir en el editor</button></div>`);
        const q = (s) => h.querySelector(s), msg = q('[data-msg]');
        const pintar = () => {
            const conWord = q('[data-word]').checked;
            const lista = archivos.filter(f => esPdf(f) || (conWord && esWord(f)));
            const nw = archivos.filter(esWord).length;
            q('[data-cuantos]').textContent = carpeta ? `«${carpeta}»: ${lista.length} archivo(s) para unir${nw && !conWord ? ` (hay ${nw} Word sin incluir)` : ''}.` : 'Ninguna carpeta elegida.';
            q('[data-lista]').innerHTML = lista.map((f, i) => `<li data-i="${i}" style="padding:3px 0">${esc(ruta(f).split('/').slice(1).join(' / '))}</li>`).join('');
            q('[data-unir]').disabled = q('[data-editor]').disabled = !lista.length;
            return lista;
        };
        q('[data-carpeta]').onchange = (e) => {
            const todos = [...e.target.files].filter(f => !oculto(ruta(f)));
            carpeta = todos.length ? ruta(todos[0]).split('/')[0] : '';
            archivos = todos.filter(f => esPdf(f) || esWord(f)).sort((a, b) => {
                // Por carpeta (las de primer nivel primero según el nombre) y luego por archivo
                const pa = ruta(a).split('/'), pb = ruta(b).split('/');
                for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
                    if (pa[i] === pb[i]) continue;
                    const aEsArchivo = i === pa.length - 1, bEsArchivo = i === pb.length - 1;
                    if (aEsArchivo !== bEsArchivo) return aEsArchivo ? -1 : 1; // archivos de la carpeta antes que sus subcarpetas
                    return orden(pa[i], pb[i]);
                }
                return pa.length - pb.length;
            });
            aviso(msg, todos.length && !archivos.length ? 'La carpeta no tiene PDF ni Word.' : '');
            pintar();
        };
        q('[data-word]').onchange = pintar;
        const marcar = (i, txt, color) => { const li = q(`[data-i="${i}"]`); if (li) { li.style.color = color || ''; li.dataset.estado = txt; li.title = txt; } };

        async function unir(destino) {
            const lista = pintar();
            if (!lista.length) return;
            const botones = [q('[data-unir]'), q('[data-editor]')];
            botones.forEach(b => b.disabled = true);
            aviso(msg, '');
            const todo = await PDFLib.PDFDocument.create();
            const entradas = [], fallos = [];
            try {
                for (const [i, f] of lista.entries()) {
                    botones[0].textContent = `Uniendo ${i + 1} de ${lista.length}…`;
                    try {
                        let bytes;
                        if (esWord(f)) bytes = (await PascalWord.convertir(f, { modo: 'servidor', sinRespaldo: true })).bytes;
                        else bytes = new Uint8Array(await f.arrayBuffer());
                        if (!/%PDF-/.test(new TextDecoder('latin1').decode(bytes.subarray(0, 1024)))) throw new Error('no es un PDF válido');
                        const d = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
                        const inicio = todo.getPageCount();
                        (await todo.copyPages(d, d.getPageIndices())).forEach(p => todo.addPage(p));
                        if (todo.getPageCount() > inicio) entradas.push({ ruta: ruta(f), pagina: inicio });
                        marcar(i, '✓', '#16a34a');
                    } catch (e) {
                        fallos.push(ruta(f).split('/').pop());
                        marcar(i, 'no se pudo unir: ' + (e.message || ''), '#dc2626');
                    }
                    await new Promise(r => setTimeout(r, 0));
                }
                if (!todo.getPageCount()) throw new Error('No se pudo unir ningún archivo.');
                if (q('[data-marcadores]').checked) escribirMarcadores(todo, entradas);
                botones[0].textContent = 'Guardando…';
                const bytes = await todo.save();
                const nombre = (carpeta || 'Carpeta').replace(/[\\/:*?"<>|]+/g, '_') + '_unido.pdf';
                aviso(msg, `Listo: ${entradas.length} archivo(s), ${todo.getPageCount()} páginas.${fallos.length ? ` No se pudieron unir: ${fallos.join(', ')}.` : ''}`, !fallos.length);
                if (destino === 'editor') {
                    PascalCuenta.ui.cerrar();
                    await importPDFFile(new File([bytes], nombre, { type: 'application/pdf' }), false);
                } else downloadBlob(new Blob([bytes], { type: 'application/pdf' }), nombre);
            } catch (e) {
                aviso(msg, e.message || 'No se pudo unir la carpeta.');
            } finally {
                botones[0].textContent = 'Unir y descargar';
                botones.forEach(b => b.disabled = false);
            }
        }
        q('[data-unir]').onclick = () => unir('descarga');
        q('[data-editor]').onclick = () => unir('editor');
    }

    if (typeof SUITE_CATEGORIES !== 'undefined' && SUITE_CATEGORIES.pages) {
        const t = SUITE_CATEGORIES.pages.tools, i = t.findIndex(x => /^Unir otros PDF/.test(x.label));
        t.splice(i >= 0 ? i + 1 : t.length, 0, { label: 'Unir PDF de una carpeta', icon: 'fa-folder-tree', action: () => abrir() });
    }
    window.PascalUnirCarpeta = { abrir };
})();
