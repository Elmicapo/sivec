const path = require('node:path');
const PDFDocument = require('pdfkit');

const LOGO = path.join(process.env.SIVEC_WEB_DIR || path.resolve(__dirname, '../../../frontend/public'), 'icons/sivec-192.png');
const MARGEN = 40;
const VERDE = '#173F35';
const TEXTO = '#1F2937';
const RELLENO = 7;

function tomarTexto(doc, texto, ancho, alto) {
    if (doc.heightOfString(texto, { width: ancho }) <= alto) return [texto, ''];

    let inicio = 1;
    let fin = texto.length;
    while (inicio < fin) {
        const mitad = Math.ceil((inicio + fin) / 2);
        if (doc.heightOfString(texto.slice(0, mitad), { width: ancho }) <= alto) inicio = mitad;
        else fin = mitad - 1;
    }
    const fragmento = texto.slice(0, inicio);
    const espacio = fragmento.search(/\s+\S*$/u);
    const corte = espacio > 0 ? espacio : inicio;
    return [texto.slice(0, corte), texto.slice(corte).trimStart()];
}

function generarPdf(titulo, descripcion, tablas, generacion = new Date()) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: MARGEN, bufferPages: true, info: { Title: titulo, Author: 'SIVEC Apartadó' } });
        const partes = [];
        doc.on('data', parte => partes.push(parte));
        doc.on('error', reject);
        doc.on('end', () => resolve(Buffer.concat(partes)));

        const ancho = doc.page.width - 2 * MARGEN;
        const limite = doc.page.height - 70;
        const fecha = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long' }).format(generacion);
        doc.image(LOGO, MARGEN, MARGEN, { fit: [48, 48] });
        doc.fillColor(VERDE).font('Helvetica-Bold').fontSize(11).text('SIVEC Apartadó', 100, 43);
        doc.fontSize(22).text(titulo, 100, doc.y + 3, { width: ancho - 60 });
        doc.fillColor(TEXTO).font('Helvetica').fontSize(10)
            .text(`Fecha de generación · ${fecha}`, MARGEN, Math.max(doc.y + 12, 101), { width: ancho })
            .text(descripcion || 'Sin filtros', { width: ancho });
        doc.moveDown(1.1);

        for (const { titulo: nombre, columnas, filas, proporciones } of tablas) {
            const pesos = proporciones || columnas.map(() => 1);
            const total = pesos.reduce((suma, peso) => suma + peso, 0);
            const anchos = pesos.map(peso => ancho * peso / total);
            function configurarLetra(cabecera) {
                doc.font(cabecera ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5);
            }
            function altura(celdas) {
                return Math.max(25, ...celdas.map((texto, i) =>
                    doc.heightOfString(texto, { width: anchos[i] - 2 * RELLENO }) + 2 * RELLENO));
            }
            function dibujarFila(celdas, alto, fondo, color) {
                const y = doc.y;
                let x = MARGEN;
                doc.rect(MARGEN, y, ancho, alto).fill(fondo);
                celdas.forEach((texto, i) => {
                    doc.fillColor(color).text(texto, x + RELLENO, y + RELLENO, {
                        width: anchos[i] - 2 * RELLENO,
                        align: /^[0-9]+$/.test(texto) ? 'right' : 'left'
                    });
                    x += anchos[i];
                });
                doc.moveTo(MARGEN, y + alto).lineTo(MARGEN + ancho, y + alto).strokeColor('#DCE5DF').lineWidth(.45).stroke();
                doc.y = y + alto;
            }
            function encabezado(continuacion = false) {
                doc.fillColor(VERDE).font('Helvetica-Bold').fontSize(13)
                    .text(continuacion ? nombre + ' (continuación)' : nombre, MARGEN, doc.y, { width: ancho });
                doc.moveDown(.35);
                configurarLetra(true);
                dibujarFila(columnas, altura(columnas), VERDE, '#FFFFFF');
            }

            configurarLetra(true);
            if (doc.y + altura(columnas) + 55 > limite) doc.addPage();
            encabezado();
            filas.forEach((fila, indice) => {
                let celdas = fila.map(valor => String(valor ?? '—'));
                const fondo = indice % 2 ? '#F5F7F5' : '#FFFFFF';
                configurarLetra(false);
                while (altura(celdas) > limite - doc.y) {
                    doc.addPage();
                    encabezado(true);
                    configurarLetra(false);
                    if (altura(celdas) <= limite - doc.y) break;
                    const fragmentos = celdas.map((texto, i) =>
                        tomarTexto(doc, texto, anchos[i] - 2 * RELLENO, limite - doc.y - 2 * RELLENO));
                    const visibles = fragmentos.map(([texto]) => texto);
                    dibujarFila(visibles, altura(visibles), fondo, TEXTO);
                    celdas = fragmentos.map(([, resto]) => resto);
                }
                dibujarFila(celdas, altura(celdas), fondo, TEXTO);
            });
            if (!filas.length) doc.fillColor(TEXTO).font('Helvetica').fontSize(9.5)
                .text('Sin resultados.', MARGEN + RELLENO, doc.y + RELLENO);
            doc.y += 19;
        }
        const paginas = doc.bufferedPageRange();
        for (let i = 0; i < paginas.count; i++) {
            doc.switchToPage(i);
            const y = doc.page.height - 56;
            doc.moveTo(MARGEN, y - 6).lineTo(MARGEN + ancho, y - 6).strokeColor('#DCE5DF').stroke();
            doc.fillColor('#526457').font('Helvetica').fontSize(9)
                .text('SIVEC Apartadó', MARGEN, y, { lineBreak: false })
                .text(`Página ${i + 1} de ${paginas.count}`, MARGEN, y, { width: ancho, align: 'right', lineBreak: false });
        }
        doc.end();
    });
}

module.exports = { generarPdf };
