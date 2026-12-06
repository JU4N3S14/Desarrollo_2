import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { InventoryService } from '../../core/inventory.service';
import { Room, RoomStatus, RoomType } from '../../core/models';
import { InventoryPage, splitList } from './inventory.page';

const suite: RoomType = {
  id: 3,
  name: 'Suite',
  description: null,
  capacity: 4,
  pricePerNight: 450000,
  amenities: ['Jacuzzi', 'Minibar'],
  images: [],
};

const room = (id: number, number: string, status: RoomStatus): Room => ({
  id,
  number,
  floor: 3,
  status,
  roomTypeId: 3,
  roomType: suite,
});

describe('splitList', () => {
  it('separa por comas y quita vacíos', () => {
    expect(splitList(' Wi-Fi, TV ,, Minibar ')).toEqual(['Wi-Fi', 'TV', 'Minibar']);
    expect(splitList('')).toEqual([]);
  });
});

describe('InventoryPage', () => {
  const api = {
    listRoomTypes: vi.fn(),
    listRooms: vi.fn(),
    createRoomType: vi.fn(),
    updateRoomType: vi.fn(),
    deleteRoomType: vi.fn(),
    createRoom: vi.fn(),
    updateRoom: vi.fn(),
    updateRoomStatus: vi.fn(),
    deleteRoom: vi.fn(),
  };

  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset().mockReturnValue(of({})));
    api.listRoomTypes.mockReturnValue(of([suite]));
    api.listRooms.mockReturnValue(
      of([room(1, '303', RoomStatus.Available), room(2, '304', RoomStatus.Maintenance)]),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    TestBed.configureTestingModule({
      imports: [InventoryPage],
      providers: [{ provide: InventoryService, useValue: api }],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  async function render() {
    const fixture = TestBed.createComponent(InventoryPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const forms = el.querySelectorAll('form');
    const fill = (form: HTMLFormElement, name: string, value: string) => {
      const field = form.querySelector<HTMLInputElement | HTMLSelectElement>(
        `[formcontrolname="${name}"]`,
      )!;
      field.value = value;
      field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
    };
    const submit = async (form: HTMLFormElement) => {
      form.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    return { fixture, el, typeForm: forms[0], roomForm: forms[1], fill, submit };
  }

  const buttons = (el: HTMLElement, text: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].filter(
      (b) => b.textContent?.trim() === text,
    );

  it('lista tipos y habitaciones', async () => {
    const { el } = await render();
    const text = el.textContent ?? '';
    expect(text).toContain('Suite');
    expect(text).toContain('Jacuzzi, Minibar');
    expect(el.querySelectorAll('tbody tr')).toHaveLength(3);
  });

  it('crea un tipo con amenidades separadas por coma', async () => {
    const { typeForm, fill, submit, el } = await render();
    fill(typeForm, 'name', 'Familiar');
    fill(typeForm, 'capacity', '5');
    fill(typeForm, 'pricePerNight', '500000');
    fill(typeForm, 'amenities', 'Wi-Fi, Cocina');
    await submit(typeForm);

    expect(api.createRoomType).toHaveBeenCalledWith({
      name: 'Familiar',
      description: null,
      capacity: 5,
      pricePerNight: 500000,
      amenities: ['Wi-Fi', 'Cocina'],
      images: [],
    });
    expect(el.textContent).toContain('Tipo creado.');
  });

  it('no envía el tipo si el formulario es inválido', async () => {
    const { typeForm, submit, el } = await render();
    await submit(typeForm);
    expect(api.createRoomType).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Revisa los campos');
  });

  it('edita y elimina un tipo', async () => {
    const { el, typeForm, fill, submit } = await render();
    buttons(el, 'Editar')[0].click();
    fill(typeForm, 'capacity', '6');
    await submit(typeForm);
    expect(api.updateRoomType).toHaveBeenCalledWith(3, expect.objectContaining({ capacity: 6 }));

    buttons(el, 'Eliminar')[0].click();
    expect(api.deleteRoomType).toHaveBeenCalledWith(3);
  });

  it('muestra el error de la API al eliminar un tipo con habitaciones', async () => {
    api.deleteRoomType.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'El tipo de habitación 3 tiene habitaciones asociadas' },
          }),
      ),
    );
    const { el, fixture } = await render();
    buttons(el, 'Eliminar')[0].click();
    await fixture.whenStable();
    expect(el.querySelector('.alert.error')?.textContent).toContain('habitaciones asociadas');
  });

  it('crea, edita y elimina habitaciones', async () => {
    const { el, roomForm, fill, submit, fixture } = await render();
    fill(roomForm, 'number', '306');
    fill(roomForm, 'floor', '3');
    fill(roomForm, 'roomTypeId', '1: 3');
    await submit(roomForm);
    expect(api.createRoom).toHaveBeenCalledWith({
      number: '306',
      floor: 3,
      roomTypeId: 3,
      status: RoomStatus.Available,
    });

    buttons(el, 'Editar')[1].click();
    await fixture.whenStable();
    fill(roomForm, 'floor', '4');
    await submit(roomForm);
    expect(api.updateRoom).toHaveBeenCalledWith(1, expect.objectContaining({ floor: 4 }));

    buttons(el, 'Eliminar')[1].click();
    expect(api.deleteRoom).toHaveBeenCalledWith(1);
  });

  it('cambia el estado operativo desde la tabla', async () => {
    const { el } = await render();
    const select = el.querySelector<HTMLSelectElement>('select.status')!;
    select.value = RoomStatus.Cleaning;
    select.dispatchEvent(new Event('change'));
    expect(api.updateRoomStatus).toHaveBeenCalledWith(1, RoomStatus.Cleaning);
  });

  it('filtra habitaciones por estado', async () => {
    const { el, fixture } = await render();
    const filter = el.querySelector<HTMLSelectElement>('.section-head select')!;
    filter.value = RoomStatus.Maintenance;
    filter.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    const numbers = [...el.querySelectorAll('section:nth-of-type(2) tbody tr td:first-child')].map(
      (td) => td.textContent?.trim(),
    );
    expect(numbers).toEqual(['304']);
  });

  it('no borra si el usuario cancela', async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    const { el } = await render();
    buttons(el, 'Eliminar').forEach((b) => b.click());
    expect(api.deleteRoomType).not.toHaveBeenCalled();
    expect(api.deleteRoom).not.toHaveBeenCalled();
  });
});
