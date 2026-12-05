import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { RoomType } from '../room-types/room-type.entity';
import { Room } from './room.entity';
import { RoomStatus } from './room-status.enum';
import { RoomsService } from './rooms.service';

const pgError = (code: string) =>
  new QueryFailedError('INSERT', [], { code } as unknown as Error);

describe('RoomsService', () => {
  let service: RoomsService;
  const repo = {
    create: jest.fn((dto: Partial<Room>) => ({ ...dto })),
    save: jest.fn((room: Partial<Room>) => Promise.resolve({ id: 1, ...room })),
    find: jest.fn(),
    findOneBy: jest.fn(),
    remove: jest.fn(),
  };
  const roomTypes = { existsBy: jest.fn() };

  const room = (overrides: Partial<Room> = {}): Room =>
    ({
      id: 1,
      number: '101',
      floor: 1,
      status: RoomStatus.AVAILABLE,
      roomTypeId: 1,
      roomType: { id: 1 } as RoomType,
      ...overrides,
    }) as Room;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        RoomsService,
        { provide: getRepositoryToken(Room), useValue: repo },
        { provide: getRepositoryToken(RoomType), useValue: roomTypes },
      ],
    }).compile();
    service = moduleRef.get(RoomsService);
  });

  describe('create', () => {
    const dto = { number: '101', floor: 1, roomTypeId: 1 };

    it('crea la habitación si el tipo existe', async () => {
      roomTypes.existsBy.mockResolvedValue(true);
      await expect(service.create(dto)).resolves.toMatchObject(dto);
    });

    it('lanza 404 si el tipo no existe', async () => {
      roomTypes.existsBy.mockResolvedValue(false);
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('lanza 409 si el número ya existe', async () => {
      roomTypes.existsBy.mockResolvedValue(true);
      repo.save.mockRejectedValueOnce(pgError('23505'));
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('propaga otros errores de la base de datos', async () => {
      roomTypes.existsBy.mockResolvedValue(true);
      repo.save.mockRejectedValueOnce(pgError('XX000'));
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        QueryFailedError,
      );
    });
  });

  it('findAll filtra por estado y tipo, ordenado por número', async () => {
    repo.find.mockResolvedValue([]);
    await service.findAll({ status: RoomStatus.CLEANING, roomTypeId: 2 });
    expect(repo.find).toHaveBeenCalledWith({
      where: { status: RoomStatus.CLEANING, roomTypeId: 2 },
      order: { number: 'ASC' },
    });
  });

  it('findAll sin filtros', async () => {
    repo.find.mockResolvedValue([]);
    await service.findAll();
    expect(repo.find).toHaveBeenCalledWith({
      where: { status: undefined, roomTypeId: undefined },
      order: { number: 'ASC' },
    });
  });

  it('findOne lanza 404 si no existe', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(9)).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('update', () => {
    it('actualiza sin cambiar de tipo', async () => {
      repo.findOneBy.mockResolvedValue(room());
      await service.update(1, { floor: 2 });
      expect(roomTypes.existsBy).not.toHaveBeenCalled();
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ floor: 2 }),
      );
    });

    it('valida el nuevo tipo y suelta la relación cargada', async () => {
      repo.findOneBy.mockResolvedValue(room());
      roomTypes.existsBy.mockResolvedValue(true);
      await service.update(1, { roomTypeId: 3 });
      const saved = repo.save.mock.calls[0][0];
      expect(saved.roomTypeId).toBe(3);
      expect(saved.roomType).toBeUndefined();
    });

    it('lanza 404 si el nuevo tipo no existe', async () => {
      repo.findOneBy.mockResolvedValue(room());
      roomTypes.existsBy.mockResolvedValue(false);
      await expect(service.update(1, { roomTypeId: 3 })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  it('updateStatus cambia el estado operativo', async () => {
    repo.findOneBy.mockResolvedValue(room());
    const updated = await service.updateStatus(1, RoomStatus.MAINTENANCE);
    expect(updated.status).toBe(RoomStatus.MAINTENANCE);
  });

  it('remove elimina la habitación', async () => {
    const r = room();
    repo.findOneBy.mockResolvedValue(r);
    await service.remove(1);
    expect(repo.remove).toHaveBeenCalledWith(r);
  });

  describe('reservabilidad (RF-04)', () => {
    it.each([
      [RoomStatus.AVAILABLE, true],
      [RoomStatus.OCCUPIED, true],
      [RoomStatus.CLEANING, true],
      [RoomStatus.MAINTENANCE, false],
    ])('estado %s → reservable: %s', (status, expected) => {
      expect(service.isBookable({ status })).toBe(expected);
    });

    it('assertBookable devuelve la habitación si se puede reservar', async () => {
      const r = room();
      repo.findOneBy.mockResolvedValue(r);
      await expect(service.assertBookable(1)).resolves.toBe(r);
    });

    it('assertBookable lanza 422 si está en mantenimiento', async () => {
      repo.findOneBy.mockResolvedValue(
        room({ status: RoomStatus.MAINTENANCE }),
      );
      await expect(service.assertBookable(1)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
    });
  });
});
