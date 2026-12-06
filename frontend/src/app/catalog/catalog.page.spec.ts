import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CatalogService } from '../core/catalog.service';
import { InventoryService } from '../core/inventory.service';
import { CatalogItem } from '../core/models';
import { CatalogPage } from './catalog.page';

const doble: CatalogItem = {
  id: 2,
  name: 'Doble',
  capacity: 2,
  pricePerNight: 260000,
  amenities: ['Wi-Fi', 'Minibar'],
  images: ['/images/rooms/doble.svg'],
  availableRooms: 7,
  nights: 3,
};

describe('CatalogPage', () => {
  const catalog = { search: vi.fn() };
  const inventory = { listRoomTypes: vi.fn() };

  beforeEach(() => {
    catalog.search.mockReset().mockReturnValue(of([doble]));
    inventory.listRoomTypes.mockReset().mockReturnValue(of([doble]));
    TestBed.configureTestingModule({
      imports: [CatalogPage],
      providers: [
        { provide: CatalogService, useValue: catalog },
        { provide: InventoryService, useValue: inventory },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(CatalogPage);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('busca al abrir y muestra los resultados con el total', async () => {
    const { el } = await render();
    expect(catalog.search).toHaveBeenCalledWith({});
    expect(el.querySelector('.room h2')?.textContent).toContain('Doble');
    expect(el.querySelector('.room')?.textContent).toContain('Total 3 noches');
    expect(el.querySelector('.availability')?.textContent).toContain('7 habitaciones disponibles');
  });

  it('envía los filtros del formulario', async () => {
    const { fixture, el } = await render();
    const input = (name: string) =>
      el.querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
    for (const [name, value] of [
      ['checkIn', '2099-01-10'],
      ['checkOut', '2099-01-12'],
      ['guests', '2'],
      ['maxPrice', '300000'],
    ]) {
      input(name).value = value;
      input(name).dispatchEvent(new Event('input'));
    }
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(catalog.search).toHaveBeenLastCalledWith({
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 2,
      maxPrice: 300000,
    });
  });

  it('muestra el error de la API y lo limpia con "Limpiar"', async () => {
    catalog.search.mockReturnValueOnce(
      throwError(
        () => new HttpErrorResponse({ status: 400, error: { message: 'Fechas inválidas' } }),
      ),
    );
    const { fixture, el } = await render();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Fechas inválidas');

    el.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('indica cuando no hay resultados', async () => {
    catalog.search.mockReturnValue(of([]));
    inventory.listRoomTypes.mockReturnValue(throwError(() => new Error('x')));
    const { el } = await render();
    expect(el.textContent).toContain('No hay habitaciones que cumplan los filtros');
  });

  it('el carrusel muestra todas las fotos y filtra por el tipo de la tarjeta central', async () => {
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

  it('no muestra el carrusel con menos de dos fotos', async () => {
    const { el } = await render();
    expect(el.querySelector('app-wave-carousel')).toBeNull();
  });
});
