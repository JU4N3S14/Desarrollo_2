
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  
} from '@nestjs/common';
import { DataSource, 
  QueryFailedError,
  EntityManager,
  FindOptionsWhere,
}
  from 'typeorm';
import { randomBytes } from 'node:crypto';

import { Room } from '../rooms/room.entity';
import { RoomStatus } from '../rooms/room-status.enum';
import {
  HOTEL_TIME_ZONE,
  todayIn,
} from '../catalog/catalog.service';
import {
  type OccupiedRange,
  type RoomOccupancy, 
} from '../catalog/room-occupancy';

import { CreateReservationDto } from './dto/create-reservation.dto';
import { QueryReservationsDto } from './dto/query-reservations.dto';
import { Reservation } from './reservation.entity';
import {
  OCCUPYING_STATUSES,
  ReservationStatus,
} from './reservation-status.enum';
import { calculateReservationTotal,
  calculateRoomChangeDifference, } from './pricing';
import { calculateCancellationFee } from './cancellation';
import { ChangeRoomDto } from './dto/change-room.dto';
import { RoomChange } from './room-change.entity';


const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class ReservationsService implements RoomOccupancy {
  constructor(
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateReservationDto): Promise<Reservation> {
    this.validateDates(dto.checkIn, dto.checkOut);

    const today = todayIn(HOTEL_TIME_ZONE);

    if (dto.checkIn < today) {
      throw new BadRequestException(
        'La fecha de llegada no puede estar en el pasado',
      );
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const roomRepository = manager.getRepository(Room);
        const reservationRepository =
          manager.getRepository(Reservation);

        // Bloquea únicamente la fila de la habitación.
        // El bloqueo se mantiene durante toda la transacción.
        await manager.query(
          'SELECT id FROM rooms WHERE id = $1 FOR UPDATE',
          [dto.roomId],
        );

        // Carga la habitación y su relación roomType
        // sin aplicar FOR UPDATE sobre el LEFT JOIN.
        const room = await roomRepository.findOne({
          where: { id: dto.roomId },
        });

        if (!room) {
          throw new NotFoundException(
            `La habitación ${dto.roomId} no existe`,
          );
        }

        if (room.status === RoomStatus.MAINTENANCE) {
          throw new UnprocessableEntityException(
            `La habitación ${room.number} está en mantenimiento`,
          );
        }

        if (dto.guests > room.roomType.capacity) {
          throw new UnprocessableEntityException(
            `La habitación admite máximo ${room.roomType.capacity} huéspedes`,
          );
        }

        // Comprueba si existe otra reserva activa
        // que se cruce con las fechas solicitadas.
        const overlappingReservation =
          await reservationRepository
            .createQueryBuilder('reservation')
            .where('reservation.roomId = :roomId', {
              roomId: room.id,
            })
            .andWhere('reservation.status IN (:...statuses)', {
              statuses: [...OCCUPYING_STATUSES],
            })
            .andWhere('reservation.checkIn < :checkOut', {
              checkOut: dto.checkOut,
            })
            .andWhere('reservation.checkOut > :checkIn', {
              checkIn: dto.checkIn,
            })
            .getOne();

        if (overlappingReservation) {
          throw new ConflictException(
            'La habitación no está disponible para las fechas seleccionadas',
          );
        }

        // Calcula el precio total según las noches
        // y los posibles recargos de temporada alta.
        const total = calculateReservationTotal(
          room.roomType.pricePerNight,
          dto.checkIn,
          dto.checkOut,
        );

        const reservation = reservationRepository.create({
          code: this.generateReservationCode(),
          roomId: room.id,
          checkIn: dto.checkIn,
          checkOut: dto.checkOut,
          guests: dto.guests,
          guestName: dto.guestName.trim(),
          guestEmail: dto.guestEmail.trim().toLowerCase(),
          status: ReservationStatus.CONFIRMED,
          total,
          cancellationFee: 0,
          cancelledAt: null,
        });

        return reservationRepository.save(reservation);
      });
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code ===
          PG_UNIQUE_VIOLATION
      ) {
        throw new ConflictException(
          'No se pudo generar un código único para la reserva',
        );
      }

      throw error;
    }
  }

  /**
   * Cancela una reserva y calcula el cargo correspondiente.
   * La cancelación es gratuita hasta 48 horas antes del check-in.
   */
  async cancel(id: number): Promise<Reservation> {
    return this.dataSource.transaction(async (manager) => {
      // Bloquea la reserva para evitar cancelaciones simultáneas.
      await manager.query(
        'SELECT id FROM reservations WHERE id = $1 FOR UPDATE',
        [id],
      );

      const reservationRepository =
        manager.getRepository(Reservation);

      // Carga la reserva junto con la habitación y su tipo.
      const reservation = await reservationRepository.findOne({
        where: { id },
        relations: {
          room: {
            roomType: true,
          },
        },
      });

      if (!reservation) {
        throw new NotFoundException(
          `La reserva ${id} no existe`,
        );
      }

      // Solo se pueden cancelar reservas pendientes o confirmadas.
      if (
        reservation.status !== ReservationStatus.PENDING &&
        reservation.status !== ReservationStatus.CONFIRMED
      ) {
        throw new ConflictException(
          'La reserva no se puede cancelar porque ya no está pendiente ni confirmada',
        );
      }

      const cancellationDate = new Date();

      // Calcula el cargo de cancelación según la tarifa
      // de la primera noche y la regla de las 48 horas.
      const cancellationFee = calculateCancellationFee(
        reservation.room.roomType.pricePerNight,
        reservation.checkIn,
        cancellationDate,
      );

      reservation.status = ReservationStatus.CANCELLED;
      reservation.cancelledAt = cancellationDate;
      reservation.cancellationFee = cancellationFee;

      return reservationRepository.save(reservation);
    });
  }

    /** Lista las reservas para recepción, con filtros opcionales. */
  findAll(query: QueryReservationsDto = {}): Promise<Reservation[]> {
    const where: FindOptionsWhere<Reservation> = {};
    if (query.status) where.status = query.status;
    if (query.arrivalDate) where.checkIn = query.arrivalDate;
    if (query.departureDate) where.checkOut = query.departureDate;
    if (query.code) where.code = query.code.trim().toUpperCase();

    return this.dataSource.getRepository(Reservation).find({
      where,
      relations: { room: true },
      order: { checkIn: 'ASC', id: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Reservation> {
    const reservation = await this.dataSource
      .getRepository(Reservation)
      .findOne({ where: { id }, relations: { room: true } });

    if (!reservation) {
      throw new NotFoundException(`La reserva ${id} no existe`);
    }

    return reservation;
  }

  /**
   * Registra la llegada del huésped: la reserva pasa a "en curso" y la
   * habitación a "ocupada". Solo desde el día de llegada y mientras dure
   * la estadía, y con la habitación lista (disponible).
   */
  async checkIn(id: number, now = new Date()): Promise<Reservation> {
    const today = todayIn(HOTEL_TIME_ZONE, now);

    return this.dataSource.transaction(async (manager) => {
      const reservation = await this.findLocked(manager, id);

      if (reservation.status !== ReservationStatus.CONFIRMED) {
        throw new ConflictException(
          'Solo se puede hacer check-in a una reserva confirmada',
        );
      }

      if (today < reservation.checkIn) {
        throw new UnprocessableEntityException(
          `La llegada es el ${reservation.checkIn}: todavía no se puede hacer check-in`,
        );
      }

      if (today >= reservation.checkOut) {
        throw new UnprocessableEntityException(
          'La fecha de salida ya pasó: no se puede hacer check-in',
        );
      }

      const room = await this.lockRoom(manager, reservation.roomId);

      if (room.status !== RoomStatus.AVAILABLE) {
        throw new UnprocessableEntityException(
          `La habitación ${room.number} no está lista (estado: ${room.status})`,
        );
      }

      await manager
        .getRepository(Room)
        .update(room.id, { status: RoomStatus.OCCUPIED });

      reservation.status = ReservationStatus.IN_PROGRESS;
      reservation.checkedInAt = now;

      return manager.getRepository(Reservation).save(reservation);
    });
  }

  /**
   * Registra la salida: la reserva pasa a "finalizada" y la habitación a
   * "en limpieza". Se cobran las noches reservadas aunque salga antes.
   */
  async checkOut(id: number, now = new Date()): Promise<Reservation> {
    return this.dataSource.transaction(async (manager) => {
      const reservation = await this.findLocked(manager, id);

      if (reservation.status !== ReservationStatus.IN_PROGRESS) {
        throw new ConflictException(
          'Solo se puede hacer check-out a una estadía en curso',
        );
      }

      const room = await this.lockRoom(manager, reservation.roomId);

      await manager
        .getRepository(Room)
        .update(room.id, { status: RoomStatus.CLEANING });

      reservation.status = ReservationStatus.COMPLETED;
      reservation.checkedOutAt = now;

      return manager.getRepository(Reservation).save(reservation);
    });
  }

  

  /**
   * Devuelve los IDs de habitaciones que tienen reservas
   * activas que se cruzan con el periodo solicitado.
   */
  async findOccupiedRoomIds(
    checkIn: string,
    checkOut: string,
  ): Promise<number[]> {
    const reservations = await this.dataSource
      .getRepository(Reservation)
      .createQueryBuilder('reservation')
      .select(['reservation.roomId'])
      .where('reservation.status IN (:...statuses)', {
        statuses: [...OCCUPYING_STATUSES],
      })
      .andWhere('reservation.checkIn < :checkOut', { checkOut })
      .andWhere('reservation.checkOut > :checkIn', { checkIn })
      .getMany();

    return [
      ...new Set(
        reservations.map((reservation) => reservation.roomId),
      ),
    ];
  }


    /**
   * Pasa al huésped a otra habitación durante la estadía. La anterior queda
   * en limpieza y el total se ajusta solo por las noches que faltan.
   */
  async changeRoom(
    id: number,
    dto: ChangeRoomDto,
    userId: number,
    now = new Date(),
  ): Promise<Reservation> {
    const today = todayIn(HOTEL_TIME_ZONE, now);

    return this.dataSource.transaction(async (manager) => {
      const reservation = await this.findLocked(manager, id);

      if (reservation.status !== ReservationStatus.IN_PROGRESS) {
        throw new ConflictException(
          'Solo se puede cambiar de habitación en una estadía en curso',
        );
      }

      if (today >= reservation.checkOut) {
        throw new UnprocessableEntityException(
          'No quedan noches por cobrar: corresponde hacer check-out',
        );
      }

      if (dto.roomId === reservation.roomId) {
        throw new UnprocessableEntityException(
          'El huésped ya está en esa habitación',
        );
      }

            const [currentRoom, newRoom] = await this.lockRoomPair(
        manager,
        reservation.roomId,
        dto.roomId,
      );

      if (newRoom.status !== RoomStatus.AVAILABLE) {
        throw new UnprocessableEntityException(
          `La habitación ${newRoom.number} no está lista (estado: ${newRoom.status})`,
        );
      }

      if (reservation.guests > newRoom.roomType.capacity) {
        throw new UnprocessableEntityException(
          `La habitación admite máximo ${newRoom.roomType.capacity} huéspedes`,
        );
      }
            const reservationRepository = manager.getRepository(Reservation);

      // Otra reserva que necesite la habitación nueva antes de la salida.
      const overlappingReservation = await reservationRepository
        .createQueryBuilder('reservation')
        .where('reservation.roomId = :roomId', { roomId: newRoom.id })
        .andWhere('reservation.status IN (:...statuses)', {
          statuses: [...OCCUPYING_STATUSES],
        })
        .andWhere('reservation.checkIn < :checkOut', {
          checkOut: reservation.checkOut,
        })
        .andWhere('reservation.checkOut > :today', { today })
        .getOne();

      if (overlappingReservation) {
        throw new ConflictException(
          `La habitación ${newRoom.number} está reservada antes de la salida del huésped`,
        );
      }
            const priceDifference = calculateRoomChangeDifference(
        currentRoom.roomType.pricePerNight,
        newRoom.roomType.pricePerNight,
        today,
        reservation.checkOut,
      );

      const roomRepository = manager.getRepository(Room);
      await roomRepository.update(currentRoom.id, {
        status: RoomStatus.CLEANING,
      });
      await roomRepository.update(newRoom.id, {
        status: RoomStatus.OCCUPIED,
      });

      await manager.getRepository(RoomChange).save({
        reservationId: reservation.id,
        fromRoomId: currentRoom.id,
        toRoomId: newRoom.id,
        changedById: userId,
        reason: dto.reason.trim(),
        effectiveDate: today,
        priceDifference,
      });

      reservation.roomId = newRoom.id;
      reservation.total += priceDifference;

      return reservationRepository.save(reservation);
    });
  }


  /**
   * Devuelve las estancias activas que se cruzan con el mes
   * consultado, conservando sus fechas originales.
   */
  async findOccupiedRanges(
    from: string,
    to: string,
  ): Promise<OccupiedRange[]> {
    const reservations = await this.dataSource
      .getRepository(Reservation)
      .createQueryBuilder('reservation')
      .select([
        'reservation.roomId',
        'reservation.checkIn',
        'reservation.checkOut',
      ])
      .where('reservation.status IN (:...statuses)', {
        statuses: [...OCCUPYING_STATUSES],
      })
      .andWhere('reservation.checkIn < :to', { to })
      .andWhere('reservation.checkOut > :from', { from })
      .getMany();

    return reservations.map((reservation) => ({
      roomId: reservation.roomId,
      checkIn: reservation.checkIn,
      checkOut: reservation.checkOut,
    }));
  }

  private validateDates(
    checkIn: string,
    checkOut: string,
  ): void {
    const isValidDate = (value: string): boolean => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    };

    if (!isValidDate(checkIn) || !isValidDate(checkOut)) {
      throw new BadRequestException(
        'Las fechas deben ser válidas y tener formato YYYY-MM-DD',
      );
    }

    if (checkIn >= checkOut) {
      throw new BadRequestException(
        'La fecha de salida debe ser posterior a la llegada',
      );
    }
  }

  private generateReservationCode(): string {
    return `HB-${randomBytes(4).toString('hex').toUpperCase()}`;
  }

    /** Bloquea la reserva hasta el final de la transacción y la carga. */
  private async findLocked(
    manager: EntityManager,
    id: number,
  ): Promise<Reservation> {
    await manager.query(
      'SELECT id FROM reservations WHERE id = $1 FOR UPDATE',
      [id],
    );

    const reservation = await manager
      .getRepository(Reservation)
      .findOne({ where: { id } });

    if (!reservation) {
      throw new NotFoundException(`La reserva ${id} no existe`);
    }

    return reservation;
  }

  /** Bloquea la fila de la habitación y la carga con su estado actual. */
  private async lockRoom(
    manager: EntityManager,
    roomId: number,
  ): Promise<Room> {
    await manager.query('SELECT id FROM rooms WHERE id = $1 FOR UPDATE', [
      roomId,
    ]);

    const room = await manager
      .getRepository(Room)
      .findOne({ where: { id: roomId } });

    if (!room) {
      throw new NotFoundException(`La habitación ${roomId} no existe`);
    }

    return room;
  }

    /**
   * Bloquea dos habitaciones siempre en orden de id, para que dos cambios
   * cruzados no se queden esperando el uno al otro (deadlock).
   */
  private async lockRoomPair(
    manager: EntityManager,
    currentRoomId: number,
    newRoomId: number,
  ): Promise<[currentRoom: Room, newRoom: Room]> {
    if (currentRoomId < newRoomId) {
      const currentRoom = await this.lockRoom(manager, currentRoomId);
      const newRoom = await this.lockRoom(manager, newRoomId);
      return [currentRoom, newRoom];
    }

    const newRoom = await this.lockRoom(manager, newRoomId);
    const currentRoom = await this.lockRoom(manager, currentRoomId);
    return [currentRoom, newRoom];
  }
  
}
