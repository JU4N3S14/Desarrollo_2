import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { StockService } from './stock.service';

describe('StockService', () => {
  let http: HttpTestingController;
  let service: StockService;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(StockService);
  });

  afterEach(() => http.verify());

  it('consulta el catálogo y las alertas', () => {
    service.listItems().subscribe();
    service.listAlerts().subscribe();
    http.expectOne({ method: 'GET', url: `${api}/supply-items` }).flush([]);
    http.expectOne({ method: 'GET', url: `${api}/stock/alerts` }).flush([]);
  });

  it('consulta las existencias de una habitación', () => {
    service.listRoomStock(7).subscribe();
    http.expectOne({ method: 'GET', url: `${api}/stock/rooms/7` }).flush([]);
  });

  it('fija la existencia con PUT', () => {
    service.setRoomStock(7, 2, { quantity: 10, minQuantity: 3 }).subscribe();
    const req = http.expectOne({ method: 'PUT', url: `${api}/stock/rooms/7/items/2` });
    expect(req.request.body).toEqual({ quantity: 10, minQuantity: 3 });
    req.flush({});
  });

  it('reabastece con POST', () => {
    service.restock(7, 2, 5).subscribe();
    const req = http.expectOne({ method: 'POST', url: `${api}/stock/rooms/7/items/2/restock` });
    expect(req.request.body).toEqual({ amount: 5 });
    req.flush({});
  });

    it('carga un consumo a la reserva con POST', () => {
    service.addConsumption(2, 1, 3).subscribe();
    const req = http.expectOne({ method: 'POST', url: `${api}/consumptions` });
    expect(req.request.body).toEqual({ reservationId: 2, itemId: 1, quantity: 3 });
    req.flush({});
  });

});
