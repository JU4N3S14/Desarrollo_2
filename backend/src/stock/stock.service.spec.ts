import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { Room } from '../rooms/room.entity';
import { RoomStock } from './room-stock.entity';
import { StockService } from './stock.service';
import { SupplyCategory } from './supply-category.enum';
import { SupplyItem } from './supply-item.entity';

const pgError = (code: string) =>
  new QueryFailedError('INSERT', [], { code } as unknown as Error);

describe('StockService', () => {
  let service: StockService;

  const items = {
    create: jest.fn((dto: Partial<SupplyItem>) => ({ ...dto })),
    save: jest.fn((item: Partial<SupplyItem>) =>
      Promise.resolve({ id: 1, ...item }),
    ),
    find: jest.fn(),
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
  };
  const stock = {
    create: jest.fn((dto: Partial<RoomStock>) => ({ ...dto })),
    save: jest.fn((row: Partial<RoomStock>) => Promise.resolve(row)),
    find: jest.fn(),
    findOneBy: jest.fn(),
    findOneByOrFail: jest.fn(),
    increment: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const rooms = { existsBy: jest.fn() };
  const queryBuilder = {
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };

  const stockRow = (overrides: Partial<RoomStock> = {}): RoomStock =>
    ({
      id: 1,
      roomId: 1,
      itemId: 1,
      quantity: 6,
      minQuantity: 2,
      ...overrides,
    }) as RoomStock;

  beforeEach(async () => {
    jest.clearAllMocks();
    rooms.existsBy.mockResolvedValue(true);
    items.existsBy.mockResolvedValue(true);
    stock.createQueryBuilder.mockReturnValue(queryBuilder);

    const moduleRef = await Test.createTestingModule({
      providers: [
        StockService,
        { provide: getRepositoryToken(SupplyItem), useValue: items },
        { provide: getRepositoryToken(RoomStock), useValue: stock },
        { provide: getRepositoryToken(Room), useValue: rooms },
      ],
    }).compile();
    service = moduleRef.get(StockService);
  });

  describe('createItem', () => {
    it('crea un artículo del minibar con su precio', async () => {
      const dto = {
        name: 'Agua 500 ml',
        category: SupplyCategory.MINIBAR,
        unitPrice: 4000,
      };
      await expect(service.createItem(dto)).resolves.toMatchObject(dto);
    });

    it('ignora el precio si el artículo no es del minibar', async () => {
      await expect(
        service.createItem({
          name: 'Toalla de baño',
          category: SupplyCategory.LINEN,
          unitPrice: 5000,
        }),
      ).resolves.toMatchObject({ unitPrice: null });
    });

    it('deja el precio en null si es minibar y no lo traen', async () => {
      await expect(
        service.createItem({
          name: 'Snack',
          category: SupplyCategory.MINIBAR,
        }),
      ).resolves.toMatchObject({ unitPrice: null });
    });

    it('lanza 409 si el nombre ya existe', async () => {
      items.save.mockRejectedValueOnce(pgError('23505'));
      await expect(
        service.createItem({ name: 'Agua', category: SupplyCategory.KIT }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('propaga otros errores de la base de datos', async () => {
      items.save.mockRejectedValueOnce(pgError('XX000'));
      await expect(
        service.createItem({ name: 'Agua', category: SupplyCategory.KIT }),
      ).rejects.toBeInstanceOf(QueryFailedError);
    });

    it('propaga errores que no vienen de la base de datos', async () => {
      items.save.mockRejectedValueOnce(new Error('boom'));
      await expect(
        service.createItem({ name: 'Agua', category: SupplyCategory.KIT }),
      ).rejects.toThrow('boom');
    });
  });

  it('findItems los devuelve ordenados por nombre', async () => {
    items.find.mockResolvedValue([]);
    await service.findItems();
    expect(items.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
  });

  describe('updateItem', () => {
    const item = () => ({
      id: 1,
      name: 'Agua 500 ml',
      category: SupplyCategory.MINIBAR,
      unitPrice: 4000,
    });

    it('lanza 404 si el artículo no existe', async () => {
      items.findOneBy.mockResolvedValue(null);
      await expect(
        service.updateItem(9, { unitPrice: 4500 }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(items.save).not.toHaveBeenCalled();
    });

    it('actualiza el artículo', async () => {
      items.findOneBy.mockResolvedValue(item());
      await service.updateItem(1, { unitPrice: 4500 });
      expect(items.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1, unitPrice: 4500 }),
      );
    });

    it('lanza 409 si el nuevo nombre ya existe', async () => {
      items.findOneBy.mockResolvedValue(item());
      items.save.mockRejectedValueOnce(pgError('23505'));
      await expect(
        service.updateItem(1, { name: 'Agua' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('propaga otros errores de la base de datos', async () => {
      items.findOneBy.mockResolvedValue(item());
      items.save.mockRejectedValueOnce(pgError('XX000'));
      await expect(
        service.updateItem(1, { name: 'Agua' }),
      ).rejects.toBeInstanceOf(QueryFailedError);
    });
  });

  describe('findRoomStock', () => {
    it('lanza 404 si la habitación no existe', async () => {
      rooms.existsBy.mockResolvedValue(false);
      await expect(service.findRoomStock(9)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(stock.find).not.toHaveBeenCalled();
    });

    it('lista las existencias de la habitación', async () => {
      stock.find.mockResolvedValue([stockRow()]);
      await expect(service.findRoomStock(1)).resolves.toHaveLength(1);
      expect(stock.find).toHaveBeenCalledWith({
        where: { roomId: 1 },
        order: { id: 'ASC' },
      });
    });
  });

  describe('setRoomStock', () => {
    it('lanza 404 si la habitación no existe', async () => {
      rooms.existsBy.mockResolvedValue(false);
      await expect(
        service.setRoomStock(9, 1, { quantity: 3 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lanza 404 si el artículo no existe', async () => {
      items.existsBy.mockResolvedValue(false);
      await expect(
        service.setRoomStock(1, 9, { quantity: 3 }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(stock.save).not.toHaveBeenCalled();
    });

    it('crea la fila si la habitación aún no tenía el artículo', async () => {
      stock.findOneBy.mockResolvedValue(null);
      stock.findOneByOrFail.mockResolvedValue(stockRow({ itemId: 2 }));
      await service.setRoomStock(1, 2, { quantity: 6, minQuantity: 2 });
      expect(stock.create).toHaveBeenCalledWith({ roomId: 1, itemId: 2 });
      expect(stock.save).toHaveBeenCalledWith(
        expect.objectContaining({ quantity: 6, minQuantity: 2 }),
      );
    });

    it('actualiza la fila existente y conserva el mínimo si no lo envían', async () => {
      stock.findOneBy.mockResolvedValue(stockRow());
      stock.findOneByOrFail.mockResolvedValue(stockRow({ quantity: 1 }));
      await service.setRoomStock(1, 1, { quantity: 1 });
      expect(stock.create).not.toHaveBeenCalled();
      const saved = stock.save.mock.calls[0][0];
      expect(saved.quantity).toBe(1);
      expect(saved.minQuantity).toBe(2);
    });
  });

  describe('restock', () => {
    it('suma las unidades al stock actual', async () => {
      stock.increment.mockResolvedValue({ affected: 1 });
      stock.findOneByOrFail.mockResolvedValue(stockRow({ quantity: 16 }));
      await expect(service.restock(1, 1, 10)).resolves.toMatchObject({
        quantity: 16,
      });
      expect(stock.increment).toHaveBeenCalledWith(
        { roomId: 1, itemId: 1 },
        'quantity',
        10,
      );
    });

    it('lanza 404 si esa habitación no tiene el artículo', async () => {
      stock.increment.mockResolvedValue({ affected: 0 });
      await expect(service.restock(1, 9, 10)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(stock.findOneByOrFail).not.toHaveBeenCalled();
    });
  });

  it('findAlerts busca lo que está en el mínimo o por debajo', async () => {
    const alerts = [stockRow({ quantity: 1 })];
    queryBuilder.getMany.mockResolvedValue(alerts);
    await expect(service.findAlerts()).resolves.toEqual(alerts);
    expect(queryBuilder.where).toHaveBeenCalledWith(
      'stock.quantity <= stock.minQuantity',
    );
  });
});