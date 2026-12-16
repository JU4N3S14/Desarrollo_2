import { Bill } from './bill';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';

describe('BillingController', () => {
  const bill: Bill = {
    reservationId: 2,
    code: 'HB-TEST1234',
    guestName: 'Huésped de prueba',
    guestEmail: 'prueba@example.com',
    checkIn: '2026-12-15',
    checkOut: '2026-12-16',
    nights: 1,
    roomNumber: '305',
    isFinal: true,
    lodging: { roomNumber: '101', amount: 216000 },
    roomChanges: [
      {
        date: '2026-12-15',
        fromRoom: '101',
        toRoom: '305',
        reason: 'Aire dañado',
        amount: 324000,
      },
    ],
    consumptions: [
      { name: 'Agua 500 ml', quantity: 2, unitPrice: 4000, amount: 8000 },
    ],
    lodgingTotal: 540000,
    consumptionsTotal: 8000,
    total: 548000,
  };

  const service = { getBill: jest.fn() };
  const controller = new BillingController(
    service as unknown as BillingService,
  );

  /** Genera el PDF de una cuenta y lo devuelve como texto para revisarlo. */
  const downloadPdf = async (data: Bill) => {
    service.getBill.mockResolvedValue(data);
    const file = await controller.getBillPdf(2);
    const content = (file.getStream().read() as Buffer).toString('latin1');
    return { headers: file.getHeaders(), content };
  };

  const countPages = (pdf: string) => pdf.match(/\/Type \/Page\b/g)?.length;

  it('devuelve la cuenta en JSON', async () => {
    service.getBill.mockResolvedValue(bill);
    await expect(controller.getBill(2)).resolves.toBe(bill);
    expect(service.getBill).toHaveBeenCalledWith(2);
  });

  it('devuelve un PDF descargable con el código de la reserva', async () => {
    const { headers, content } = await downloadPdf(bill);

    expect(headers.type).toBe('application/pdf');
    expect(headers.disposition).toBe(
      'attachment; filename="cuenta-HB-TEST1234.pdf"',
    );
    expect(headers.length).toBe(content.length);
    expect(content.startsWith('%PDF-')).toBe(true);
    expect(countPages(content)).toBe(1);
  });

  it('usa otra página si los consumos no caben en la primera', async () => {
    const { content } = await downloadPdf({
      ...bill,
      isFinal: false,
      nights: 3,
      consumptions: Array.from({ length: 40 }, () => bill.consumptions[0]),
    });

    expect(countPages(content)).toBe(2);
  });
});