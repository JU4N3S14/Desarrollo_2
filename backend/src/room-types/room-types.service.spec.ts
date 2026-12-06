import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { RoomType } from './room-type.entity';
import { RoomTypesService } from './room-types.service';

describe('RoomTypesService', () => {
  let service: RoomTypesService;
  const repo = {
    create: jest.fn((dto: Partial<RoomType>) => ({ ...dto })),
    save: jest.fn((entity: Partial<RoomType>) =>
      Promise.resolve({ id: 1, ...entity }),
    ),
    find: jest.fn(),
    findOneBy: jest.fn(),
    remove: jest.fn(),
  };

  const suite: RoomType = {
    id: 1,
    name: 'Suite',
    description: null,
    capacity: 4,
    pricePerNight: 350000,
    amenities: ['wifi'],
    images: [],
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        RoomTypesService,
        { provide: getRepositoryToken(RoomType), useValue: repo },
      ],
    }).compile();
    service = moduleRef.get(RoomTypesService);
  });

  it('crea un tipo de habitación', async () => {
    const created = await service.create({
      name: 'Suite',
      capacity: 4,
      pricePerNight: 350000,
    });
    expect(repo.create).toHaveBeenCalled();
    expect(created).toMatchObject({ id: 1, name: 'Suite' });
  });

  it('lista ordenado por id', async () => {
    repo.find.mockResolvedValue([suite]);
    await expect(service.findAll()).resolves.toEqual([suite]);
    expect(repo.find).toHaveBeenCalledWith({ order: { id: 'ASC' } });
  });

  it('devuelve un tipo existente', async () => {
    repo.findOneBy.mockResolvedValue(suite);
    await expect(service.findOne(1)).resolves.toBe(suite);
  });

  it('lanza 404 si el tipo no existe', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('actualiza solo los campos enviados', async () => {
    repo.findOneBy.mockResolvedValue({ ...suite });
    const updated = await service.update(1, { pricePerNight: 400000 });
    expect(updated).toMatchObject({ name: 'Suite', pricePerNight: 400000 });
  });

  it('elimina un tipo existente', async () => {
    repo.findOneBy.mockResolvedValue(suite);
    await service.remove(1);
    expect(repo.remove).toHaveBeenCalledWith(suite);
  });

  it('responde 409 si el tipo tiene habitaciones asociadas', async () => {
    repo.findOneBy.mockResolvedValue(suite);
    repo.remove.mockRejectedValueOnce(
      new QueryFailedError('DELETE', [], { code: '23503' } as unknown as Error),
    );
    await expect(service.remove(1)).rejects.toBeInstanceOf(ConflictException);
  });

  it('propaga otros errores de la base de datos', async () => {
    repo.findOneBy.mockResolvedValue(suite);
    repo.remove.mockRejectedValueOnce(new Error('conexión perdida'));
    await expect(service.remove(1)).rejects.toThrow('conexión perdida');
  });
});
