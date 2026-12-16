import PDFDocument from 'pdfkit';
import { Bill } from './bill';

const MARGIN = 50;
const AMOUNT_WIDTH = 110;
const ROW_GAP = 8;

const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

function formatNights(nights: number): string {
  return nights === 1 ? '1 noche' : `${nights} noches`;
}

/** Genera la cuenta en PDF y la devuelve completa en memoria. */
export function renderBillPdf(bill: Bill): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      info: { Title: `Cuenta ${bill.code}`, Author: 'Hotel Bahía' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawHeader(doc, bill);
    drawLodging(doc, bill);
    drawConsumptions(doc, bill);
    drawTotal(doc, bill);

    doc.end();
  });
}

function drawHeader(doc: PDFKit.PDFDocument, bill: Bill): void {
  doc.font('Helvetica-Bold').fontSize(22).text('Hotel Bahía');
  doc
    .font('Helvetica')
    .fontSize(12)
    .text(bill.isFinal ? 'Cuenta de la estadía' : 'Cuenta parcial')
    .moveDown();

  doc
    .fontSize(11)
    .text(`Reserva: ${bill.code}`)
    .text(`Huésped: ${bill.guestName}`)
    .text(`Correo: ${bill.guestEmail}`)
    .text(`Habitación: ${bill.roomNumber}`)
    .text(`Llegada: ${bill.checkIn}`)
    .text(`Salida: ${bill.checkOut} (${formatNights(bill.nights)})`);
}

function drawLodging(doc: PDFKit.PDFDocument, bill: Bill): void {
  drawSectionTitle(doc, 'Alojamiento');
  drawRow(
    doc,
    `Habitación ${bill.lodging.roomNumber}, ${formatNights(bill.nights)}`,
    bill.lodging.amount,
  );
  for (const change of bill.roomChanges) {
    drawRow(
      doc,
      `${change.date}: cambio de la ${change.fromRoom} a la ${change.toRoom} (${change.reason})`,
      change.amount,
    );
  }
  drawRow(doc, 'Subtotal alojamiento', bill.lodgingTotal, true);
}

function drawConsumptions(doc: PDFKit.PDFDocument, bill: Bill): void {
  drawSectionTitle(doc, 'Minibar');
  for (const item of bill.consumptions) {
    drawRow(
      doc,
      `${item.quantity} × ${item.name} (${cop.format(item.unitPrice)} c/u)`,
      item.amount,
    );
  }
  drawRow(doc, 'Subtotal minibar', bill.consumptionsTotal, true);
}

function drawTotal(doc: PDFKit.PDFDocument, bill: Bill): void {
  doc.moveDown().fontSize(14);
  drawRow(doc, 'TOTAL', bill.total, true);
}

function drawSectionTitle(doc: PDFKit.PDFDocument, title: string): void {
  doc.moveDown().font('Helvetica-Bold').fontSize(13).text(title, MARGIN);
  doc.moveDown(0.5).fontSize(11);
}

/** Dibuja una línea: el texto a la izquierda y el valor a la derecha. */
function drawRow(
  doc: PDFKit.PDFDocument,
  label: string,
  amount: number,
  bold = false,
): void {
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');

  const pageWidth = doc.page.width - MARGIN * 2;
  const labelWidth = pageWidth - AMOUNT_WIDTH;
  const height = doc.heightOfString(label, { width: labelWidth });

  // Si la línea no cabe completa, pasa a la página siguiente.
  if (doc.y + height > doc.page.height - MARGIN) {
    doc.addPage();
  }

  const y = doc.y;
  doc.text(label, MARGIN, y, { width: labelWidth });
  doc.text(cop.format(amount), MARGIN + labelWidth, y, {
    width: AMOUNT_WIDTH,
    align: 'right',
  });
  doc.x = MARGIN;
  doc.y = y + height + ROW_GAP;
}