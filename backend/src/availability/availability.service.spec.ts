import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { In, Not } from 'typeorm';
import { ROOM_OCCUPANCY } from '../catalog/room-occupancy';
import { RoomType } from '../room-types/room-type.entity';
import { Room } from '../rooms/room.entity';
import { RoomStatus } from '../rooms/room-status.enum';
import { AvailabilityService } from './availability.service';

const TODAY = '2026-12-05';

const roomType = (id: number, name: string, capacity: number): RoomType => ({
  id,
  name,
  description: null,
  capacity,
  pricePerNight: capacity * 100000,
  amenities: [],
  images: [],
});

const SENCILLA = roomType(1, 'Sencilla', 1);
const DOBLE = roomType(2, 'Doble', 2);

const room = (
  id: number,
  number: string,
  type: RoomType,
  status = RoomStatus.AVAILABLE,
): Room =>
  ({
    id,
    number,
    floor: 1,
    status,
    roomTypeId: type.id,
    roomType: type,
  }) as Room;

describe('AvailabilityService', () => {
  let service: AvailabilityService;
  const rooms = { find: jest.fn() };
  const occupancy = {
    findOccupiedRoomIds: jest.fn(),
    findOccupiedRanges: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AvailabilityService,
        { provide: getRepositoryToken(Room), useValue: rooms },
        { provide: ROOM_OCCUPANCY, useValue: occupancy },
      ],
    }).compile();
    service = moduleRef.get(AvailabilityService);

    rooms.find.mockResolvedValue([
      room(1, '101', SENCILLA),
      room(2, '102', SENCILLA),
      room(3, '201', DOBLE),
    ]);
    occupancy.findOccupiedRoomIds.mockResolvedValue([]);
    occupancy.findOccupiedRanges.mockResolvedValue([]);
  });

  describe('findFree', () => {
    const range = { checkIn: '2026-12-20', checkOut: '2026-12-23' };

    it('lista las habitaciones libres con noches y datos del tipo', async () => {
      const result = await service.findFree(range, TODAY);
      expect(result.nights).toBe(3);
      expect(result.rooms.map((r) => r.number)).toEqual(['101', '102', '201']);
      expect(result.rooms[2].roomType).toEqual({
        id: 2,
        name: 'Doble',
        capacity: 2,
        pricePerNight: 200000,
      });
      expect(occupancy.findOccupiedRoomIds).toHaveBeenCalledWith(
        '2026-12-20',
        '2026-12-23',
      );
    });

    it('excluye las habitaciones en mantenimiento desde la consulta', async () => {
      await service.findFree(range, TODAY);
      expect(rooms.find).toHaveBeenCalledWith({
        where: { status: Not(In([RoomStatus.MAINTENANCE])) },
        order: { number: 'ASC' },
      });
    });

    it('excluye las ocupadas por una reserva', async () => {
      occupancy.findOccupiedRoomIds.mockResolvedValue([1, 3]);
      const result = await service.findFree(range, TODAY);
      expect(result.rooms.map((r) => r.number)).toEqual(['102']);
    });

    it('devuelve lista vacía si todas están ocupadas', async () => {
      occupancy.findOccupiedRoomIds.mockResolvedValue([1, 2, 3]);
      await expect(service.findFree(range, TODAY)).resolves.toMatchObject({
        rooms: [],
      });
    });

    it('filtra por capacidad de huéspedes', async () => {
      const result = await service.findFree({ ...range, guests: 2 }, TODAY);
      expect(result.rooms.map((r) => r.number)).toEqual(['201']);
    });

    it('filtra por tipo de habitación', async () => {
      await service.findFree({ ...range, roomTypeId: 2 }, TODAY);
      expect(rooms.find).toHaveBeenCalledWith({
        where: { status: Not(In([RoomStatus.MAINTENANCE])), roomTypeId: 2 },
        order: { number: 'ASC' },
      });
    });

    it('acepta llegar hoy', async () => {
      await expect(
        service.findFree({ checkIn: TODAY, checkOut: '2026-12-06' }, TODAY),
      ).resolves.toMatchObject({ nights: 1 });
    });

    it.each([
      [{ checkIn: '2026-12-01', checkOut: '2026-12-03' }, 'pasado'],
      [{ checkIn: '2026-12-20', checkOut: '2026-12-20' }, 'posterior'],
      [{ checkIn: '2026-12-20', checkOut: '2026-12-18' }, 'posterior'],
    ])('rechaza el rango inválido %o', async (query, message) => {
      const promise = service.findFree(query, TODAY);
      await expect(promise).rejects.toBeInstanceOf(BadRequestException);
      await expect(promise).rejects.toThrow(message);
    });

    it('usa la fecha de hoy del hotel por defecto', async () => {
      await expect(
        service.findFree({ checkIn: '2099-01-10', checkOut: '2099-01-12' }),
      ).resolves.toMatchObject({ nights: 2 });
    });
  });

  describe('calendar', () => {
    it('marca los días ocupados y deja libre el de salida', async () => {
      occupancy.findOccupiedRanges.mockResolvedValue([
        { roomId: 1, checkIn: '2026-12-10', checkOut: '2026-12-12' },
      ]);
      const result = await service.calendar('2026-12');
      expect(occupancy.findOccupiedRanges).toHaveBeenCalledWith(
        '2026-12-01',
        '2027-01-01',
      );
      expect(result.days).toHaveLength(31);
      const r101 = result.rooms.find((r) => r.number === '101');
      expect(r101?.occupiedDays).toEqual(['2026-12-10', '2026-12-11']);
      expect(
        result.rooms.find((r) => r.number === '102')?.occupiedDays,
      ).toEqual([]);
    });

    it('une varias estancias de la misma habitación y recorta al mes', async () => {
      occupancy.findOccupiedRanges.mockResolvedValue([
        { roomId: 1, checkIn: '2026-11-29', checkOut: '2026-12-02' },
        { roomId: 1, checkIn: '2026-12-30', checkOut: '2027-01-03' },
      ]);
      const result = await service.calendar('2026-12');
      expect(result.rooms[0].occupiedDays).toEqual([
        '2026-12-01',
        '2026-12-30',
        '2026-12-31',
      ]);
    });

    it('resume cuántas habitaciones hay ocupadas por día', async () => {
      occupancy.findOccupiedRanges.mockResolvedValue([
        { roomId: 1, checkIn: '2026-12-10', checkOut: '2026-12-12' },
        { roomId: 3, checkIn: '2026-12-11', checkOut: '2026-12-13' },
      ]);
      const { summary } = await service.calendar('2026-12');
      const at = (d: string) => summary.find((s) => s.date === d);
      expect(at('2026-12-10')).toEqual({
        date: '2026-12-10',
        occupied: 1,
        total: 3,
      });
      expect(at('2026-12-11')?.occupied).toBe(2);
      expect(at('2026-12-12')?.occupied).toBe(1);
      expect(at('2026-12-13')?.occupied).toBe(0);
    });

    it('incluye las habitaciones en mantenimiento con su estado', async () => {
      rooms.find.mockResolvedValue([
        room(1, '101', SENCILLA, RoomStatus.MAINTENANCE),
      ]);
      const result = await service.calendar('2026-12');
      expect(result.rooms[0]).toMatchObject({
        number: '101',
        status: RoomStatus.MAINTENANCE,
        roomTypeName: 'Sencilla',
      });
    });

    it('usa el mes actual del hotel por defecto', async () => {
      const result = await service.calendar();
      expect(result.month).toMatch(/^\d{4}-\d{2}$/);
      expect(result.days.length).toBeGreaterThanOrEqual(28);
    });
  });
});
