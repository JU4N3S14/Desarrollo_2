import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { InventoryService } from '../../core/inventory.service';
import {
  Room,
  RoomStatus,
  RoomStock,
  RoomType,
  StockAlert,
  SupplyCategory,
  SupplyItem,
} from '../../core/models';
import { StockService } from '../../core/stock.service';
import { StockPage } from './stock.page';

const suite: RoomType = {
  id: 3,
  name: 'Suite',
  description: null,
  capacity: 4,
  pricePerNight: 450000,
  amenities: [],
  images: [],
};

const room = (id: number, number: string): Room => ({
  id,
  number,
  floor: 3,
  status: RoomStatus.Available,
  roomTypeId: 3,
  roomType: suite,
});

const agua: SupplyItem = {
  id: 1,
  name: 'Agua 500 ml',
  category: SupplyCategory.Minibar,
  unitPrice: 4000,
};
const toalla: SupplyItem = {
  id: 2,
  name: 'Toalla de baño',
  category: SupplyCategory.Linen,
  unitPrice: null,
};

const stockRow = (
  id: number,
  item: SupplyItem,
  quantity: number,
  minQuantity: number,
): RoomStock => ({ id, roomId: 1, itemId: item.id, item, quantity, minQuantity });

const lowAlert: StockAlert = {
  ...stockRow(1, agua, 1, 2),
  room: { id: 1, number: '303', floor: 3 },
};

describe('StockPage', () => {
  const stockApi = {
    listItems: vi.fn(),
    listAlerts: vi.fn(),
    listRoomStock: vi.fn(),
    setRoomStock: vi.fn(),
    restock: vi.fn(),
  };
  const inventoryApi = { listRooms: vi.fn() };

  beforeEach(() => {
    Object.values(stockApi).forEach((fn) => fn.mockReset().mockReturnValue(of({})));
    stockApi.listItems.mockReturnValue(of([agua, toalla]));
    stockApi.listAlerts.mockReturnValue(of([lowAlert]));
    stockApi.listRoomStock.mockReturnValue(
      of([stockRow(1, agua, 1, 2), stockRow(2, toalla, 8, 2)]),
    );
    inventoryApi.listRooms.mockReset().mockReturnValue(of([room(1, '303'), room(2, '304')]));
    TestBed.configureTestingModule({
      imports: [StockPage],
      providers: [
        { provide: StockService, useValue: stockApi },
        { provide: InventoryService, useValue: inventoryApi },
      ],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  async function render() {
    const fixture = TestBed.createComponent(StockPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const selectRoom = async (id: string) => {
      const select = el.querySelector<HTMLSelectElement>('.section-head select')!;
      select.value = id;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    // El formulario solo existe después de elegir una habitación.
    const form = () => el.querySelector('form')!;
    const fill = (name: string, value: string) => {
      const field = form().querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    };
    // Elige una opción por posición (0 es "Selecciona…").
    const pick = (name: string, index: number) => {
      const field = form().querySelector<HTMLSelectElement>(`[formcontrolname="${name}"]`)!;
      field.selectedIndex = index;
      field.dispatchEvent(new Event('change'));
    };
    const submit = async () => {
      form().dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    return { fixture, el, selectRoom, fill, pick, submit };
  }

  const buttons = (el: HTMLElement, text: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].filter(
      (b) => b.textContent?.trim() === text,
    );

  it('lista las existencias bajas con su habitación', async () => {
    const { el } = await render();
    const rows = el.querySelectorAll('section:nth-of-type(1) tbody tr');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('303');
    expect(rows[0].textContent).toContain('Agua 500 ml');
  });

  it('avisa cuando no hay nada por reabastecer', async () => {
    stockApi.listAlerts.mockReturnValue(of([]));
    const { el } = await render();
    expect(el.textContent).toContain('Nada por reabastecer.');
  });

  it('pide elegir una habitación antes de mostrar la dotación', async () => {
    const { el } = await render();
    expect(el.textContent).toContain('Elige una habitación');
    expect(el.querySelector('form')).toBeNull();
    expect(stockApi.listRoomStock).not.toHaveBeenCalled();
  });

  it('carga la dotación de la habitación elegida y marca lo bajo', async () => {
    const { el, selectRoom } = await render();
    await selectRoom('1');

    expect(stockApi.listRoomStock).toHaveBeenCalledWith(1);
    const rows = el.querySelectorAll('section:nth-of-type(2) tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].classList.contains('low')).toBe(true);
    expect(rows[0].textContent).toContain('Bajo');
    expect(rows[1].classList.contains('low')).toBe(false);
    expect(rows[1].textContent).toContain('OK');
  });

  it('guarda una existencia nueva', async () => {
    const { el, selectRoom, fill, pick, submit } = await render();
    await selectRoom('1');
    pick('itemId', 2);
    fill('quantity', '10');
    fill('minQuantity', '3');
    await submit();

    expect(stockApi.setRoomStock).toHaveBeenCalledWith(1, 2, { quantity: 10, minQuantity: 3 });
    expect(el.textContent).toContain('Existencia guardada.');
  });

  it('no envía la existencia si el formulario es inválido', async () => {
    const { el, selectRoom, submit } = await render();
    await selectRoom('1');
    await submit();
    expect(stockApi.setRoomStock).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Revisa los campos');
  });

  it('edita una existencia y conserva el mínimo', async () => {
    const { el, fixture, selectRoom, fill, submit } = await render();
    await selectRoom('1');
    buttons(el, 'Editar')[0].click();
    await fixture.whenStable();
    fill('quantity', '7');
    await submit();

    expect(stockApi.setRoomStock).toHaveBeenCalledWith(1, 1, { quantity: 7, minQuantity: 2 });
  });

  it('reabastece con la cantidad indicada', async () => {
    const { el, fixture, selectRoom } = await render();
    await selectRoom('1');
    const amount = el.querySelector<HTMLInputElement>('.restock input')!;
    amount.value = '5';
    buttons(el, 'Reabastecer')[0].click();
    await fixture.whenStable();

    expect(stockApi.restock).toHaveBeenCalledWith(1, 1, 5);
    expect(el.textContent).toContain('Agua 500 ml: se agregaron 5.');
  });

  it('rechaza reabastecer con una cantidad inválida', async () => {
    const { el, fixture, selectRoom } = await render();
    await selectRoom('1');
    const amount = el.querySelector<HTMLInputElement>('.restock input')!;
    amount.value = '0';
    buttons(el, 'Reabastecer')[0].click();
    await fixture.whenStable();

    expect(stockApi.restock).not.toHaveBeenCalled();
    expect(el.querySelector('.alert.error')?.textContent).toContain('mayor que cero');
  });

  it('muestra el error de la API', async () => {
    stockApi.restock.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { message: 'Esa habitación no tiene ese artículo en su dotación' },
          }),
      ),
    );
    const { el, fixture, selectRoom } = await render();
    await selectRoom('1');
    buttons(el, 'Reabastecer')[0].click();
    await fixture.whenStable();

    expect(el.querySelector('.alert.error')?.textContent).toContain('no tiene ese artículo');
  });
});
