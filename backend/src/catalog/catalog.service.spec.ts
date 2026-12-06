import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { RoomType } from '../room-types/room-type.entity';
import { Room } from '../rooms/room.entity';
import {
  CatalogService,
  daysBetween,
  HOTEL_TIME_ZONE,
  todayIn,
} from './catalog.service';
import { NoReservationsOccupancy, ROOM_OCCUPANCY } from './room-occupancy';

const TODAY = '2026-12-05';

const type = (id: number, capacity: number, price: number): RoomType => ({
  id,
  name: `Tipo ${id}`,
  description: null,
  capacity,
  pricePerNight: price,
  amenities: [],
  images: [],
});

describe('CatalogService', () => {
  let service: CatalogService;
  const roomTypes = { find: jest.fn() };
  const rooms = { find: jest.fn() };
  const occupancy = { findOccupiedRoomIds: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        CatalogService,
        { provide: getRepositoryToken(RoomType), useValue: roomTypes },
        { provide: getRepositoryToken(Room), useValue: rooms },
        { provide: ROOM_OCCUPANCY, useValue: occupancy },
      ],
    }).compile();
    service = moduleRef.get(CatalogService);

    roomTypes.find.mockResolvedValue([type(1, 1, 180000), type(2, 2, 260000)]);
    rooms.find.mockResolvedValue([
      { id: 10, roomTypeId: 1 },
      { id: 11, roomTypeId: 1 },
      { id: 20, roomTypeId: 2 },
    ]);
    occupancy.findOccupiedRoomIds.mockResolvedValue([]);
  });

  it('sin filtros devuelve todos los tipos con habitaciones reservables', async () => {
    const result = await service.search({}, TODAY);
    expect(roomTypes.find).toHaveBeenCalledWith({
      where: {},
      order: { pricePerNight: 'ASC' },
    });
    expect(occupancy.findOccupiedRoomIds).not.toHaveBeenCalled();
    expect(result.map((r) => [r.id, r.availableRooms, r.nights])).toEqual([
      [1, 2, null],
      [2, 1, null],
    ]);
  });

  it('sin fechas incluye tipos sin habitaciones disponibles', async () => {
    rooms.find.mockResolvedValue([{ id: 10, roomTypeId: 1 }]);
    const result = await service.search({}, TODAY);
    expect(result.find((r) => r.id === 2)?.availableRooms).toBe(0);
  });

  it('filtra por huéspedes, tipo y rango de precio', async () => {
    await service.search(
      { guests: 2, roomTypeId: 2, minPrice: 100, maxPrice: 300000 },
      TODAY,
    );
    expect(roomTypes.find).toHaveBeenCalledWith({
      where: {
        id: 2,
        capacity: MoreThanOrEqual(2),
        pricePerNight: Between(100, 300000),
      },
      order: { pricePerNight: 'ASC' },
    });
  });

  it.each([
    [{ minPrice: 100 }, MoreThanOrEqual(100)],
    [{ maxPrice: 200 }, LessThanOrEqual(200)],
  ])('filtra por un solo límite de precio %o', async (query, operator) => {
    await service.search(query, TODAY);
    expect(roomTypes.find).toHaveBeenCalledWith({
      where: { pricePerNight: operator },
      order: { pricePerNight: 'ASC' },
    });
  });

  it('con fechas descuenta las ocupadas y oculta los tipos sin cupo', async () => {
    occupancy.findOccupiedRoomIds.mockResolvedValue([10, 20]);
    const result = await service.search(
      { checkIn: '2026-12-20', checkOut: '2026-12-23' },
      TODAY,
    );
    expect(occupancy.findOccupiedRoomIds).toHaveBeenCalledWith(
      '2026-12-20',
      '2026-12-23',
    );
    expect(result).toEqual([
      expect.objectContaining({ id: 1, availableRooms: 1, nights: 3 }),
    ]);
  });

  it('acepta llegar hoy', async () => {
    await expect(
      service.search({ checkIn: TODAY, checkOut: '2026-12-06' }, TODAY),
    ).resolves.toHaveLength(2);
  });

  it('no consulta habitaciones si ningún tipo cumple', async () => {
    roomTypes.find.mockResolvedValue([]);
    await expect(service.search({ guests: 9 }, TODAY)).resolves.toEqual([]);
    expect(rooms.find).not.toHaveBeenCalled();
  });

  it.each([
    [{ checkIn: '2026-12-20' }, 'ninguna'],
    [{ checkOut: '2026-12-20' }, 'ninguna'],
    [{ checkIn: '2026-12-01', checkOut: '2026-12-03' }, 'pasado'],
    [{ checkIn: '2026-12-20', checkOut: '2026-12-20' }, 'posterior'],
    [{ checkIn: '2026-12-20', checkOut: '2026-12-18' }, 'posterior'],
    [{ minPrice: 500, maxPrice: 100 }, 'mínimo'],
  ])('rechaza filtros inválidos %o', async (query, message) => {
    const promise = service.search(query, TODAY);
    await expect(promise).rejects.toBeInstanceOf(BadRequestException);
    await expect(promise).rejects.toThrow(message);
  });

  it('usa la fecha de hoy del hotel por defecto', async () => {
    await expect(service.search({})).resolves.toHaveLength(2);
  });
});

describe('utilidades de fechas', () => {
  it('daysBetween cuenta noches, incluso al cambiar de mes y año', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2026-12-05', '2026-12-05')).toBe(0);
  });

  it('todayIn usa la zona horaria del hotel', () => {
    // 3:00 UTC del 6 de diciembre todavía es 5 de diciembre en Bogotá (UTC−5).
    const now = new Date('2026-12-06T03:00:00Z');
    expect(todayIn(HOTEL_TIME_ZONE, now)).toBe('2026-12-05');
  });

  it('NoReservationsOccupancy no marca ninguna habitación ocupada', async () => {
    await expect(
      new NoReservationsOccupancy().findOccupiedRoomIds(),
    ).resolves.toEqual([]);
  });
});
