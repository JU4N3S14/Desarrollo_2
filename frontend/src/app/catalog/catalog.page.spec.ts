import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AvailabilityService } from '../core/availability.service';
import { InventoryService } from '../core/inventory.service';
import { Room, RoomStatus, RoomType } from '../core/models';
import { CatalogPage } from './catalog.page';

const sencilla: RoomType = {
  id: 1,
  name: 'Sencilla',
  description: null,
  capacity: 1,
  pricePerNight: 180000,
  amenities: ['Wi-Fi'],
  images: ['/s-1.webp'],
};
const doble: RoomType = {
  id: 2,
  name: 'Doble',
  description: null,
  capacity: 2,
  pricePerNight: 260000,
  amenities: ['Wi-Fi', 'Minibar'],
  images: ['/d-1.webp', '/d-2.webp'],
};
const suite: RoomType = {
  id: 3,
  name: 'Suite',
  description: null,
  capacity: 4,
  pricePerNight: 450000,
  amenities: ['Jacuzzi'],
  images: ['/su-1.webp'],
};

const room = (id: number, number: string, type: RoomType, status = RoomStatus.Available): Room => ({
  id,
  number,
  floor: Number(number[0]),
  status,
  roomTypeId: type.id,
  roomType: type,
});

describe('CatalogPage', () => {
  const inventory = { listRoomTypes: vi.fn(), listRooms: vi.fn() };
  const availability = { findFree: vi.fn() };

  beforeEach(() => {
    inventory.listRoomTypes.mockReset().mockReturnValue(of([sencilla, doble, suite]));
    inventory.listRooms
      .mockReset()
      .mockReturnValue(
        of([room(3, '201', doble), room(1, '101', sencilla), room(2, '102', sencilla)]),
      );
    availability.findFree.mockReset().mockReturnValue(of({ rooms: [] }));
    TestBed.configureTestingModule({
      imports: [CatalogPage],
      providers: [
        provideRouter([]),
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

  const cards = (el: HTMLElement) => [...el.querySelectorAll('.unit')];
  const numbers = (el: HTMLElement) =>
    cards(el).map((c) => c.querySelector('h3')?.textContent?.trim());

  /** Llena fechas en el buscador de la portada y lo envía. */
  async function searchDates(fixture: { whenStable(): Promise<unknown> }, el: HTMLElement) {
    type(el, '#buscar [formcontrolname="checkIn"]', '2099-01-10');
    type(el, '#buscar [formcontrolname="checkOut"]', '2099-01-13');
    el.querySelector<HTMLFormElement>('#buscar')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  const setFilter = async (
    fixture: { whenStable(): Promise<unknown> },
    el: HTMLElement,
    index: number,
    value: string,
  ) => {
    const input = el.querySelectorAll<HTMLInputElement>('.filters input')[index];
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  it('muestra la portada con el botón para ver las habitaciones', async () => {
    const { el } = await render();
    expect(el.querySelector('.hero h1')?.textContent).toContain('Tu refugio frente al mar');
    expect(el.querySelector('.hero #buscar')).toBeNull();
    expect(el.querySelector('.hero__cta')?.textContent).toContain('Ver habitaciones');
  });

  it('el buscador está sobre las habitaciones, con fechas, huéspedes y filtros', async () => {
    const { el } = await render();
    const bar = el.querySelector('#habitaciones #buscar')!;
    expect(bar.querySelectorAll('input')).toHaveLength(5);
    expect(bar.querySelector('select')).not.toBeNull();
    expect(bar.compareDocumentPosition(el.querySelector('.grid')!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('"Ver habitaciones" baja hasta la sección de habitaciones', async () => {
    const { el } = await render();
    const target = el.querySelector<HTMLElement>('#habitaciones')!;
    target.scrollIntoView = vi.fn();
    document.body.appendChild(el);
    el.querySelector<HTMLButtonElement>('.hero__cta')!.click();
    expect(target.scrollIntoView).toHaveBeenCalled();
    el.remove();
  });

  it('muestra cada habitación ordenada por número, con piso, precio y amenidades', async () => {
    const { el } = await render();
    expect(numbers(el)).toEqual(['Habitación 101', 'Habitación 102', 'Habitación 201']);
    const first = cards(el)[0];
    expect(first.textContent).toContain('Sencilla');
    expect(first.textContent).toContain('Piso 1');
    expect(first.textContent).toMatch(/180[.,]000/);
    expect(first.querySelectorAll('.amenities app-amenity-icon')).toHaveLength(1);
    expect(el.querySelector('.rooms .section-title p')?.textContent).toContain('3 habitaciones');
  });

  it('no muestra las habitaciones en mantenimiento', async () => {
    inventory.listRooms.mockReturnValue(
      of([room(1, '101', sencilla), room(2, '102', sencilla, RoomStatus.Maintenance)]),
    );
    const { el } = await render();
    expect(numbers(el)).toEqual(['Habitación 101']);
  });

  it('rota las fotos entre las habitaciones del mismo tipo', async () => {
    inventory.listRooms.mockReturnValue(
      of([room(1, '201', doble), room(2, '202', doble), room(3, '203', doble)]),
    );
    const { el } = await render();
    const srcs = cards(el).map((c) => c.querySelector('img')!.getAttribute('src'));
    expect(srcs).toEqual(['/d-1.webp', '/d-2.webp', '/d-1.webp']);
  });

  it('indica cuando no hay habitaciones', async () => {
    inventory.listRooms.mockReturnValue(of([]));
    const { el } = await render();
    expect(el.textContent).toContain('No hay habitaciones libres con esos filtros');
  });

  it('muestra el error si no se pueden cargar las habitaciones', async () => {
    inventory.listRooms.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: { message: 'Sin servicio' } })),
    );
    const { el } = await render();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Sin servicio');
  });

  describe('filtros', () => {
    it('por tipo', async () => {
      const { fixture, el } = await render();
      const select = el.querySelector<HTMLSelectElement>('.filters select')!;
      select.selectedIndex = 2;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      expect(numbers(el)).toEqual(['Habitación 201']);
    });

    it('por precio máximo y mínimo', async () => {
      const { fixture, el } = await render();
      await setFilter(fixture, el, 4, '200000'); // máx.
      expect(numbers(el)).toEqual(['Habitación 101', 'Habitación 102']);
      await setFilter(fixture, el, 3, '190000'); // mín.
      expect(numbers(el)).toEqual([]);
    });

    it('por huéspedes, desde el buscador de la portada', async () => {
      const { fixture, el } = await render();
      type(el, '#buscar [formcontrolname="guests"]', '2');
      el.querySelector<HTMLFormElement>('#buscar')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      expect(numbers(el)).toEqual(['Habitación 201']);
    });

    it('avisa si el precio mínimo es mayor que el máximo', async () => {
      const { fixture, el } = await render();
      await setFilter(fixture, el, 3, '300000');
      await setFilter(fixture, el, 4, '200000');
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('precio mínimo');
      expect(numbers(el)).toEqual([]);
    });

    it('"Limpiar filtros" vuelve a mostrar todas', async () => {
      const { fixture, el } = await render();
      await setFilter(fixture, el, 4, '200000');
      expect(cards(el)).toHaveLength(2);
      el.querySelector<HTMLButtonElement>('.clear')!.click();
      await fixture.whenStable();
      expect(cards(el)).toHaveLength(3);
    });
  });

  describe('fechas', () => {
    it('muestra solo las habitaciones libres y enlaza a la reserva con esa habitación', async () => {
      availability.findFree.mockReturnValue(of({ rooms: [{ id: 3 }] }));
      const { fixture, el } = await render();
      await searchDates(fixture, el);

      expect(availability.findFree).toHaveBeenCalledWith({
        checkIn: '2099-01-10',
        checkOut: '2099-01-13',
      });
      expect(numbers(el)).toEqual(['Habitación 201']);
      expect(el.querySelector('.rooms .section-title p')?.textContent).toContain(
        'libres en tus fechas',
      );

      const link = el.querySelector<HTMLAnchorElement>('.unit a.btn-pill')!;
      expect(link.textContent).toContain('Reservar');
      const url = TestBed.inject(Router).parseUrl(link.getAttribute('href')!);
      expect(url.root.children['primary'].segments[0].path).toBe('reservar');
      expect(url.queryParams).toMatchObject({
        roomId: '3',
        roomTypeId: '2',
        checkIn: '2099-01-10',
        checkOut: '2099-01-13',
      });
    });

    it('muestra el error de la API sin habitaciones', async () => {
      availability.findFree.mockReturnValue(
        throwError(
          () => new HttpErrorResponse({ status: 400, error: { message: 'Fechas inválidas' } }),
        ),
      );
      const { fixture, el } = await render();
      await searchDates(fixture, el);
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Fechas inválidas');
      expect(cards(el)).toHaveLength(0);
    });

    it('sin fechas dice "Elegir fechas" y enfoca la llegada', async () => {
      const { el } = await render();
      const button = el.querySelector<HTMLButtonElement>('.unit .btn-pill')!;
      expect(button.textContent).toContain('Elegir fechas');

      document.body.appendChild(el); // para que document.querySelector la encuentre
      button.click();
      expect(document.activeElement).toBe(el.querySelector('#buscar [formcontrolname="checkIn"]'));
      el.remove();
    });
  });

  describe('insignias', () => {
    it('"Mejor precio" para el tipo más económico y "Lujo" para el más caro', async () => {
      inventory.listRooms.mockReturnValue(
        of([room(1, '101', sencilla), room(2, '201', doble), room(3, '301', suite)]),
      );
      const { el } = await render();
      const badges = cards(el).map((c) => c.querySelector('.badge')?.textContent?.trim() ?? null);
      expect(badges).toEqual(['Mejor precio', null, 'Lujo']);
    });

    it('sin insignias si solo hay un tipo', async () => {
      inventory.listRoomTypes.mockReturnValue(of([sencilla]));
      const { el } = await render();
      expect(el.querySelector('.badge')).toBeNull();
    });
  });

  describe('carrusel', () => {
    it('muestra todas las fotos y filtra por el tipo de la tarjeta central', async () => {
      const { fixture, el } = await render();
      const slides = el.querySelectorAll<HTMLButtonElement>('.wave__card');
      expect(slides).toHaveLength(4); // 1 Sencilla + 2 Doble + 1 Suite
      slides[1].click(); // con 4 tarjetas, la centrada es la segunda (primera foto de la Doble)
      await fixture.whenStable();
      expect(numbers(el)).toEqual(['Habitación 201']);
    });

    it('no se muestra con menos de dos fotos', async () => {
      inventory.listRoomTypes.mockReturnValue(of([sencilla]));
      const { el } = await render();
      expect(el.querySelector('app-wave-carousel')).toBeNull();
    });
  });
});
