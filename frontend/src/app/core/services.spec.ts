import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { CatalogService } from './catalog.service';
import { InventoryService } from './inventory.service';
import { RoomStatus } from './models';

describe('servicios de la API', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('CatalogService envía solo los filtros con valor', () => {
    TestBed.inject(CatalogService)
      .search({ checkIn: '2026-12-20', checkOut: '2026-12-22', guests: 2, minPrice: 0 })
      .subscribe();
    const req = http.expectOne((r) => r.url === `${api}/catalog`);
    expect(req.request.params.keys().sort()).toEqual(['checkIn', 'checkOut', 'guests', 'minPrice']);
    expect(req.request.params.get('minPrice')).toBe('0');
    req.flush([]);
  });

  it('InventoryService usa los endpoints de tipos', () => {
    const svc = TestBed.inject(InventoryService);
    const input = {
      name: 'Suite',
      description: null,
      capacity: 4,
      pricePerNight: 1,
      amenities: [],
      images: [],
    };
    svc.listRoomTypes().subscribe();
    svc.createRoomType(input).subscribe();
    svc.updateRoomType(3, { capacity: 5 }).subscribe();
    svc.deleteRoomType(3).subscribe();

    http.expectOne({ method: 'GET', url: `${api}/room-types` }).flush([]);
    expect(http.expectOne({ method: 'POST', url: `${api}/room-types` }).request.body).toEqual(
      input,
    );
    http.expectOne({ method: 'PATCH', url: `${api}/room-types/3` }).flush({});
    http.expectOne({ method: 'DELETE', url: `${api}/room-types/3` }).flush(null);
  });

  it('InventoryService usa los endpoints de habitaciones', () => {
    const svc = TestBed.inject(InventoryService);
    svc.listRooms({ status: RoomStatus.Cleaning, roomTypeId: 2 }).subscribe();
    svc.listRooms().subscribe();
    svc.createRoom({ number: '101', floor: 1, roomTypeId: 1 }).subscribe();
    svc.updateRoom(7, { floor: 2 }).subscribe();
    svc.updateRoomStatus(7, RoomStatus.Maintenance).subscribe();
    svc.deleteRoom(7).subscribe();

    const filtered = http.expectOne((r) => r.url === `${api}/rooms` && r.params.has('status'));
    expect(filtered.request.params.get('roomTypeId')).toBe('2');
    filtered.flush([]);
    http.expectOne((r) => r.url === `${api}/rooms` && r.method === 'GET').flush([]);
    http.expectOne({ method: 'POST', url: `${api}/rooms` }).flush({});
    http.expectOne({ method: 'PATCH', url: `${api}/rooms/7` }).flush({});
    const status = http.expectOne({ method: 'PATCH', url: `${api}/rooms/7/status` });
    expect(status.request.body).toEqual({ status: 'maintenance' });
    http.expectOne({ method: 'DELETE', url: `${api}/rooms/7` }).flush(null);
  });
});
