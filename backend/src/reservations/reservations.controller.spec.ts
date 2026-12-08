

import { ParseIntPipe } from '@nestjs/common';

import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';

describe('ReservationsController', () => {
  let controller: ReservationsController;

  const mockReservationsService = {
    create: jest.fn(),
    cancel: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    controller = new ReservationsController(
      mockReservationsService as unknown as ReservationsService,
    );
  });

  describe('create', () => {
    it('debe enviar los datos al servicio para crear una reserva', async () => {
      const dto: CreateReservationDto = {
        roomId: 6,
        checkIn: '2026-12-20',
        checkOut: '2026-12-23',
        guests: 2,
        guestName: 'Huésped de prueba',
        guestEmail: 'prueba@example.com',
      };

      const expectedResponse = {
        id: 1,
        code: 'HB-ABC12345',
        roomId: 6,
        status: 'confirmed',
      };

      mockReservationsService.create.mockResolvedValue(
        expectedResponse,
      );

      const result = await controller.create(dto);

      expect(mockReservationsService.create).toHaveBeenCalledTimes(1);
      expect(mockReservationsService.create).toHaveBeenCalledWith(dto);
      expect(result).toEqual(expectedResponse);
    });

    it('debe propagar los errores del servicio', async () => {
      const dto: CreateReservationDto = {
        roomId: 6,
        checkIn: '2026-12-20',
        checkOut: '2026-12-23',
        guests: 2,
        guestName: 'Huésped de prueba',
        guestEmail: 'prueba@example.com',
      };

      const error = new Error('Error al crear la reserva');

      mockReservationsService.create.mockRejectedValue(error);

      await expect(controller.create(dto)).rejects.toThrow(error);
    });
  });

  describe('cancel', () => {
    it('debe enviar el identificador al servicio para cancelar una reserva', async () => {
      const reservationId = 1;

      const expectedResponse = {
        id: reservationId,
        status: 'cancelled',
        cancellationFee: 0,
      };

      mockReservationsService.cancel.mockResolvedValue(
        expectedResponse,
      );

      const result = await controller.cancel(reservationId);

      expect(mockReservationsService.cancel).toHaveBeenCalledTimes(1);
      expect(mockReservationsService.cancel).toHaveBeenCalledWith(
        reservationId,
      );
      expect(result).toEqual(expectedResponse);
    });

    it('debe propagar los errores del servicio al cancelar', async () => {
      const reservationId = 999;
      const error = new Error('Reserva no encontrada');

      mockReservationsService.cancel.mockRejectedValue(error);

      await expect(
        controller.cancel(reservationId),
      ).rejects.toThrow(error);
    });
  });

  describe('validación del identificador', () => {
    it('ParseIntPipe debe convertir un identificador numérico', async () => {
      const pipe = new ParseIntPipe();

      await expect(
        pipe.transform('15', {
          type: 'param',
          metatype: Number,
          data: 'id',
        }),
      ).resolves.toBe(15);
    });

    it('ParseIntPipe debe rechazar un identificador no numérico', async () => {
      const pipe = new ParseIntPipe();

      await expect(
        pipe.transform('abc', {
          type: 'param',
          metatype: Number,
          data: 'id',
        }),
      ).rejects.toThrow();
    });
  });
});
