import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { ReservationStatus } from './models';
import { ReservationsService } from './reservations.service';

describe('ReservationsService (recepción)', () => {
  let http: HttpTestingController;
  let service: ReservationsService;
  const url = `${environment.apiUrl}/reservations`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(ReservationsService);
  });

  afterEach(() => http.verify());

  it('lista las reservas de un estado', () => {
    service.listByStatus(ReservationStatus.InProgress).subscribe();
    http.expectOne({ method: 'GET', url: `${url}?status=in_progress` }).flush([]);
  });

  it('registra la llegada y la salida', () => {
    service.checkIn(2).subscribe();
    service.checkOut(2).subscribe();
    http.expectOne({ method: 'POST', url: `${url}/2/check-in` }).flush({});
    http.expectOne({ method: 'POST', url: `${url}/2/check-out` }).flush({});
  });

  it('envía la habitación nueva y el motivo', () => {
    service.changeRoom(2, 15, 'Aire dañado').subscribe();
    const req = http.expectOne({ method: 'POST', url: `${url}/2/room-change` });
    expect(req.request.body).toEqual({ roomId: 15, reason: 'Aire dañado' });
    req.flush({});
  });

  it('consulta la cuenta y pide el PDF como archivo', () => {
    service.getBill(2).subscribe();
    service.getBillPdf(2).subscribe();
    http.expectOne({ method: 'GET', url: `${url}/2/bill` }).flush({});
    const pdf = http.expectOne({ method: 'GET', url: `${url}/2/bill/pdf` });
    expect(pdf.request.responseType).toBe('blob');
    pdf.flush(new Blob());
  });
});
