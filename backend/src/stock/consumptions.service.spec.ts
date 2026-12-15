import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Reservation } from '../reservations/reservation.entity';
import { ReservationStatus } from '../reservations/reservation-status.enum';
import { ConsumptionsService } from './consumptions.service';
import { MinibarConsumption } from './minibar-consumption.entity';
import { SupplyCategory } from './supply-category.enum';
import { SupplyItem } from './supply-item.entity';

describe('ConsumptionsService', () => {
  let service: ConsumptionsService;

  const updateBuilder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const manager = {
    findOneBy: jest.fn(),
    createQueryBuilder: jest.fn(),
    create: jest.fn((_entity: unknown, dto: object) => ({ ...dto })),
    save: jest.fn((row: object) => Promise.resolve({ id: 1, ...row })),
  };
  const dataSource = { transaction: jest.fn() };
  const consumptions = { find: jest.fn(), createQueryBuilder: jest.fn() };
  const reservations = { existsBy: jest.fn() };
  const totalBuilder = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };

  const dto = { reservationId: 10, itemId: 1, quantity: 2 };
  const reservation = (status = ReservationStatus.IN_PROGRESS) =>
    ({ id: 10, roomId: 5, status }) as Reservation;
  const item = (overrides: Partial<SupplyItem> = {}) =>
    ({
      id: 1,
      name: 'Agua 500 ml',
      category: SupplyCategory.MINIBAR,
      unitPrice: 4000,
      ...overrides,
    }) as SupplyItem;

  beforeEach(async () => {
    jest.clearAllMocks();
    manager.findOneBy.mockReset();
    updateBuilder.execute.mockReset();
    dataSource.transaction.mockImplementation((cb: (m: unknown) => unknown) =>
      cb(manager),
    );
    manager.createQueryBuilder.mockReturnValue(updateBuilder);
    consumptions.createQueryBuilder.mockReturnValue(totalBuilder);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ConsumptionsService,
        { provide: DataSource, useValue: dataSource },
        {
          provide: getRepositoryToken(MinibarConsumption),
          useValue: consumptions,
        },
        { provide: getRepositoryToken(Reservation), useValue: reservations },
      ],
    }).compile();
    service = moduleRef.get(ConsumptionsService);
  });

  describe('create', () => {
    it('descuenta el stock y guarda el consumo con el precio del momento', async () => {
      manager.findOneBy
        .mockResolvedValueOnce(reservation())
        .mockResolvedValueOnce(item());
      updateBuilder.execute.mockResolvedValue({ affected: 1 });

      await expect(service.create(dto)).resolves.toMatchObject({
        reservationId: 10,
        roomId: 5,
        itemId: 1,
        quantity: 2,
        unitPrice: 4000,
        item: { name: 'Agua 500 ml' },
      });
      expect(updateBuilder.where).toHaveBeenCalledWith(
        expect.stringContaining('quantity >= :amount'),
        { roomId: 5, itemId: 1, amount: 2 },
      );
    });

    it('redondea el precio a pesos enteros', async () => {
      manager.findOneBy
        .mockResolvedValueOnce(reservation())
        .mockResolvedValueOnce(item({ unitPrice: 3999.6 }));
      updateBuilder.execute.mockResolvedValue({ affected: 1 });
      await expect(service.create(dto)).resolves.toMatchObject({
        unitPrice: 4000,
      });
    });

    it('lanza 404 si la reserva no existe', async () => {
      manager.findOneBy.mockResolvedValueOnce(null);
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it.each([
      ReservationStatus.PENDING,
      ReservationStatus.CONFIRMED,
      ReservationStatus.COMPLETED,
      ReservationStatus.CANCELLED,
    ])('lanza 422 si la reserva está %s', async (status) => {
      manager.findOneBy.mockResolvedValueOnce(reservation(status));
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(updateBuilder.execute).not.toHaveBeenCalled();
    });

    it('lanza 404 si el artículo no existe', async () => {
      manager.findOneBy
        .mockResolvedValueOnce(reservation())
        .mockResolvedValueOnce(null);
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('lanza 422 si el artículo no es del minibar', async () => {
      manager.findOneBy
        .mockResolvedValueOnce(reservation())
        .mockResolvedValueOnce(
          item({ category: SupplyCategory.LINEN, unitPrice: null }),
        );
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
    });

    it('lanza 422 si el artículo del minibar no tiene precio', async () => {
      manager.findOneBy
        .mockResolvedValueOnce(reservation())
        .mockResolvedValueOnce(item({ unitPrice: null }));
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
    });

    it('lanza 404 si la habitación no tiene ese artículo', async () => {
      manager.findOneBy
        .mockResolvedValueOnce(reservation())
        .mockResolvedValueOnce(item())
        .mockResolvedValueOnce(null);
      updateBuilder.execute.mockResolvedValue({ affected: 0 });
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('lanza 422 con las unidades que quedan si no alcanza', async () => {
      manager.findOneBy
        .mockResolvedValueOnce(reservation())
        .mockResolvedValueOnce(item())
        .mockResolvedValueOnce({ quantity: 1 });
      updateBuilder.execute.mockResolvedValue({ affected: 0 });
      await expect(service.create(dto)).rejects.toThrow(
        'Existencias insuficientes: quedan 1',
      );
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('findByReservation', () => {
    it('lanza 404 si la reserva no existe', async () => {
      reservations.existsBy.mockResolvedValue(false);
      await expect(service.findByReservation(9)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(consumptions.find).not.toHaveBeenCalled();
    });

    it('lista los consumos de la reserva en orden', async () => {
      reservations.existsBy.mockResolvedValue(true);
      consumptions.find.mockResolvedValue([{ id: 1 }]);
      await expect(service.findByReservation(10)).resolves.toHaveLength(1);
      expect(consumptions.find).toHaveBeenCalledWith({
        where: { reservationId: 10 },
        order: { id: 'ASC' },
      });
    });
  });

  describe('totalByReservation', () => {
    it('devuelve el total como número', async () => {
      totalBuilder.getRawOne.mockResolvedValue({ total: '12000' });
      await expect(service.totalByReservation(10)).resolves.toBe(12000);
    });

    it('devuelve 0 si no hay resultado', async () => {
      totalBuilder.getRawOne.mockResolvedValue(undefined);
      await expect(service.totalByReservation(10)).resolves.toBe(0);
    });
  });
});