import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AvailabilityService } from '../core/availability.service';
import { CatalogService } from '../core/catalog.service';
import { InventoryService } from '../core/inventory.service';
import { CatalogItem, Room, RoomStatus } from '../core/models';
import { CatalogPage } from './catalog.page';

const doble: CatalogItem = {
  id: 2,
  name: 'Doble',
  description: 'Dos camas y balcón con vista al Caribe.',
  capacity: 2,
  pricePerNight: 260000,
  amenities: ['Wi-Fi', 'Minibar'],
  images: ['/images/rooms/doble-1.webp'],
  availableRooms: 7,
  nights: 3,
};

const habitacion = (id: number, number: string, status = RoomStatus.Available): Room => ({
  id,
  number,
  floor: 1,
  status,
  roomTypeId: doble.id,
  roomType: doble,
});

const sinFechas = (item: CatalogItem): CatalogItem => ({ ...item, nights: null });

describe('CatalogPage', () => {
  const catalog = { search: vi.fn() };
  const inventory = { listRoomTypes: vi.fn(), listRooms: vi.fn() };
  const availability = { findFree: vi.fn() };

  beforeEach(() => {
    catalog.search.mockReset().mockReturnValue(of([doble]));
    inventory.listRoomTypes.mockReset().mockReturnValue(of([doble]));
    inventory.listRooms.mockReset().mockReturnValue(of([]));
    availability.findFree.mockReset().mockReturnValue(of({ rooms: [] }));
    TestBed.configureTestingModule({
      imports: [CatalogPage],
      providers: [
        provideRouter([]),
        { provide: CatalogService, useValue: catalog },
        { provide: InventoryService, useValue: inventory },
        { provide: AvailabilityService, useValue: availability },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(CatalogPage);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  const type = (el: HTMLElement, selector: string, value: string, event = 'input') => {
    const input = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(event));
  };

  it('muestra la portada con el buscador', async () => {
    const { el } = await render();
    expect(el.querySelector('.hero h1')?.textContent).toContain('Tu refugio frente al mar');
    expect(el.querySelectorAll('#buscar input')).toHaveLength(3);
  });

  it('busca al abrir y muestra la tarjeta con descripción, amenidades y total', async () => {
    const { el } = await render();
    expect(catalog.search).toHaveBeenCalledWith({});
    const card = el.querySelector('.room')!;
    expect(card.querySelector('h3')?.textContent).toContain('Doble');
    expect(card.textContent).toContain('Dos camas y balcón');
    expect(card.querySelectorAll('.amenities app-amenity-icon')).toHaveLength(2);
    expect(card.querySelector('.availability')?.textContent).toContain('7 disponibles');
    expect(card.textContent).toContain('Total 3 noches');
  });

  it('el buscador de la portada envía fechas y huéspedes', async () => {
    const { fixture, el } = await render();
    type(el, '#buscar [formcontrolname="checkIn"]', '2099-01-10');
    type(el, '#buscar [formcontrolname="checkOut"]', '2099-01-12');
    type(el, '#buscar [formcontrolname="guests"]', '2');
    el.querySelector<HTMLFormElement>('#buscar')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(catalog.search).toHaveBeenLastCalledWith({
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 2,
    });
  });

  it('los filtros de la sección de habitaciones buscan al cambiar', async () => {
    const { fixture, el } = await render();
    const maxPrice = el.querySelectorAll<HTMLInputElement>('.filters input')[1];
    maxPrice.value = '300000';
    maxPrice.dispatchEvent(new Event('input'));
    maxPrice.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(catalog.search).toHaveBeenLastCalledWith({ maxPrice: 300000 });
  });

  it('muestra el error de la API y lo limpia con "Limpiar filtros"', async () => {
    catalog.search.mockReturnValueOnce(
      throwError(
        () => new HttpErrorResponse({ status: 400, error: { message: 'Fechas inválidas' } }),
      ),
    );
    const { fixture, el } = await render();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Fechas inválidas');

    el.querySelector<HTMLButtonElement>('.clear')!.click();
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('indica cuando no hay resultados', async () => {
    catalog.search.mockReturnValue(of([]));
    inventory.listRoomTypes.mockReturnValue(throwError(() => new Error('x')));
    const { el } = await render();
    expect(el.textContent).toContain('No hay habitaciones que cumplan los filtros');
  });

  it('marca "Sin disponibilidad" cuando no quedan habitaciones', async () => {
    catalog.search.mockReturnValue(of([{ ...doble, availableRooms: 0 }]));
    const { el } = await render();
    expect(el.querySelector('.availability.none')?.textContent).toContain('Sin disponibilidad');
  });

  describe('insignias', () => {
    const sencilla = { ...doble, id: 1, name: 'Sencilla', pricePerNight: 180000 };
    const suite = { ...doble, id: 3, name: 'Suite', pricePerNight: 450000 };

    it('"Mejor precio" para la más económica y "Lujo" para la más cara', async () => {
      inventory.listRoomTypes.mockReturnValue(of([suite, doble, sencilla]));
      catalog.search.mockReturnValue(of([sencilla, doble, suite]));
      const { el } = await render();
      const badges = [...el.querySelectorAll('.room')].map(
        (card) => card.querySelector('.badge')?.textContent?.trim() ?? null,
      );
      expect(badges).toEqual(['Mejor precio', null, 'Lujo']);
    });

    it('sin insignias si solo hay un tipo', async () => {
      const { el } = await render();
      expect(el.querySelector('.badge')).toBeNull();
    });
  });

  describe('botón de la tarjeta', () => {
    it('con fechas lleva a la reserva con el tipo y las fechas', async () => {
      const { fixture, el } = await render();
      type(el, '#buscar [formcontrolname="checkIn"]', '2099-01-10');
      type(el, '#buscar [formcontrolname="checkOut"]', '2099-01-13');
      await fixture.whenStable();

      const link = el.querySelector<HTMLAnchorElement>('.room .btn-pill')!;
      expect(link.textContent).toContain('Reservar');
      const url = TestBed.inject(Router).parseUrl(link.getAttribute('href')!);
      expect(url.root.children['primary'].segments[0].path).toBe('reservar');
      expect(url.queryParams).toMatchObject({
        roomTypeId: '2',
        checkIn: '2099-01-10',
        checkOut: '2099-01-13',
      });
    });

    it('sin fechas dice "Elegir fechas" y enfoca la llegada', async () => {
      catalog.search.mockReturnValue(of([sinFechas(doble)]));
      const { el } = await render();
      const button = el.querySelector<HTMLButtonElement>('.room .btn-pill')!;
      expect(button.textContent).toContain('Elegir fechas');

      document.body.appendChild(el); // para que document.querySelector la encuentre
      button.click();
      expect(document.activeElement).toBe(el.querySelector('#buscar [formcontrolname="checkIn"]'));
      el.remove();
    });
  });

  describe('carrusel', () => {
    it('muestra todas las fotos y filtra por el tipo de la tarjeta central', async () => {
      const suite = {
        ...doble,
        id: 3,
        name: 'Suite',
        images: ['/images/rooms/suite-1.webp', '/images/rooms/suite-2.webp'],
      };
      inventory.listRoomTypes.mockReturnValue(of([doble, suite]));
      const { fixture, el } = await render();

      const cards = el.querySelectorAll<HTMLButtonElement>('.wave__card');
      expect(cards).toHaveLength(3); // 1 foto de la Doble + 2 de la Suite
      cards[1].click(); // con 3 tarjetas, la centrada es la del medio (primera foto de la Suite)
      await fixture.whenStable();

      expect(catalog.search).toHaveBeenLastCalledWith({ roomTypeId: 3 });
    });

    it('no se muestra con menos de dos fotos', async () => {
      const { el } = await render();
      expect(el.querySelector('app-wave-carousel')).toBeNull();
    });
  });
  describe('habitaciones', () => {
    const cards = (el: HTMLElement) => [...el.querySelectorAll('#elige-habitacion .unit')];

    it('muestra cada habitación con su número, piso y precio, ordenadas por número', async () => {
      inventory.listRooms.mockReturnValue(of([habitacion(2, '102'), habitacion(1, '101')]));
      const { el } = await render();
      const list = cards(el);
      expect(list.map((c) => c.querySelector('h3')?.textContent?.trim())).toEqual([
        'Habitación 101',
        'Habitación 102',
      ]);
      expect(list[0].textContent).toContain('Piso 1');
      expect(list[0].textContent).toMatch(/260[.,]000/);
      expect(list[0].querySelector('.btn-pill')?.textContent).toContain('Elegir fechas');
    });

    it('no muestra las habitaciones en mantenimiento', async () => {
      inventory.listRooms.mockReturnValue(
        of([habitacion(1, '101'), habitacion(2, '102', RoomStatus.Maintenance)]),
      );
      const { el } = await render();
      expect(cards(el)).toHaveLength(1);
    });

    it('con fechas muestra solo las libres y enlaza a la reserva con esa habitación', async () => {
      inventory.listRooms.mockReturnValue(of([habitacion(1, '101'), habitacion(2, '102')]));
      availability.findFree.mockReturnValue(of({ rooms: [{ id: 2 }] }));
      const { fixture, el } = await render();
      type(el, '#buscar [formcontrolname="checkIn"]', '2099-01-10');
      type(el, '#buscar [formcontrolname="checkOut"]', '2099-01-13');
      el.querySelector<HTMLFormElement>('#buscar')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();

      expect(availability.findFree).toHaveBeenCalledWith({
        checkIn: '2099-01-10',
        checkOut: '2099-01-13',
      });
      const list = cards(el);
      expect(list).toHaveLength(1);
      const link = list[0].querySelector<HTMLAnchorElement>('a.btn-pill')!;
      const url = TestBed.inject(Router).parseUrl(link.getAttribute('href')!);
      expect(url.queryParams).toMatchObject({
        roomId: '2',
        roomTypeId: '2',
        checkIn: '2099-01-10',
        checkOut: '2099-01-13',
      });
    });

    it('respeta el precio máximo y los huéspedes', async () => {
      const suite = { ...doble, id: 3, name: 'Suite', capacity: 4, pricePerNight: 450000 };
      inventory.listRooms.mockReturnValue(
        of([habitacion(1, '101'), { ...habitacion(2, '301'), roomTypeId: 3, roomType: suite }]),
      );
      const { fixture, el } = await render();
      expect(cards(el)).toHaveLength(2);

      const maxPrice = el.querySelectorAll<HTMLInputElement>('.filters input')[1];
      maxPrice.value = '300000';
      maxPrice.dispatchEvent(new Event('input'));
      maxPrice.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      expect(cards(el)).toHaveLength(1);

      type(el, '#buscar [formcontrolname="guests"]', '3');
      el.querySelector<HTMLFormElement>('#buscar')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      expect(cards(el)).toHaveLength(0);
    });

    it('rota las fotos entre las habitaciones del mismo tipo', async () => {
      const conFotos = { ...doble, images: ['/a.webp', '/b.webp'] };
      const room = (id: number, n: string): Room => ({ ...habitacion(id, n), roomType: conFotos });
      inventory.listRooms.mockReturnValue(of([room(1, '101'), room(2, '102'), room(3, '103')]));
      const { el } = await render();
      const srcs = cards(el).map((c) => c.querySelector('img')!.getAttribute('src'));
      expect(srcs).toEqual(['/a.webp', '/b.webp', '/a.webp']);
    });
  });
});
