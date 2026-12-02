const PDFDocument = require('pdfkit');

function generarPdf(titulo, descripcion, tablas) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
        const partes = [];
        doc.on('data', parte => partes.push(parte));
        doc.on('error', reject);
        doc.on('end', () => resolve(Buffer.concat(partes)));

        const ancho = doc.page.width - 80;
        const limite = () => doc.page.height - 60;
        const fecha = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium' }).format(new Date());
        doc.fillColor('#173F35').font('Helvetica-Bold').fontSize(20).text(titulo);
        doc.moveDown(.4).fillColor('#1F2937').font('Helvetica').fontSize(10)
            .text(`Generado: ${fecha} · SIVEC Apartadó`).text(descripcion || 'Sin filtros');
        doc.moveDown();

        for (const { titulo: nombre, columnas, filas } of tablas) {
            const anchoCelda = ancho / columnas.length;
            function dibujarFila(valores, cabecera = false) {
                const y = doc.y;
                doc.font(cabecera ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
                const celdas = valores.map(valor => String(valor ?? '—'));
                const alto = Math.min(350, Math.max(23, ...celdas.map(texto =>
                    doc.heightOfString(texto, { width: anchoCelda - 12 }) + 12)));
                if (!cabecera && y + alto > limite()) {
                    doc.addPage();
                    encabezado(true);
                    return dibujarFila(valores);
                }
                doc.rect(40, y, ancho, alto).fill(cabecera ? '#173F35' : '#F5F7F5');
                doc.fillColor(cabecera ? '#FFFFFF' : '#1F2937');
                celdas.forEach((texto, i) => doc.text(texto, 46 + anchoCelda * i, y + 6,
                    { width: anchoCelda - 12, height: alto - 10, ellipsis: true }));
                doc.y = y + alto + 1;
            }
            function encabezado(continuacion = false) {
                doc.fillColor('#173F35').font('Helvetica-Bold').fontSize(13)
                    .text(continuacion ? nombre + ' (continuación)' : nombre, 40, doc.y, { width: ancho });
                doc.moveDown(.35);
                dibujarFila(columnas, true);
            }
            if (doc.y + 95 > limite()) doc.addPage();
            encabezado();
            if (filas.length) filas.forEach(fila => dibujarFila(fila));
            else doc.fillColor('#1F2937').font('Helvetica').fontSize(9).text('Sin resultados.', 40, doc.y + 8);
            doc.moveDown();
        }
        const paginas = doc.bufferedPageRange();
        for (let i = 0; i < paginas.count; i++) {
            doc.switchToPage(i);
            doc.fillColor('#64748B').font('Helvetica').fontSize(9)
                .text(`${i + 1} / ${paginas.count}`, 40, doc.page.height - 55, { width: ancho, align: 'right', lineBreak: false });
        }
        doc.end();
    });
}

module.exports = { generarPdf };
