import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReservationStatus } from '../reservations/reservation-status.enum';
import { ReservationsService } from '../reservations/reservations.service';
import { RoomChange } from '../reservations/room-change.entity';
import { ConsumptionsService } from '../stock/consumptions.service';
import { Bill, buildBill } from './bill';

/** Estados en los que el huésped ya llegó y, por tanto, hay cuenta. */
const BILLABLE_STATUSES: readonly ReservationStatus[] = [
  ReservationStatus.IN_PROGRESS,
  ReservationStatus.COMPLETED,
];

@Injectable()
export class BillingService {
  constructor(
    private readonly reservations: ReservationsService,
    private readonly consumptions: ConsumptionsService,
    @InjectRepository(RoomChange)
    private readonly roomChanges: Repository<RoomChange>,
  ) {}

  /** Cuenta de una estadía en curso (parcial) o finalizada (definitiva). */
  async getBill(reservationId: number): Promise<Bill> {
    const reservation = await this.reservations.findOne(reservationId);

    if (!BILLABLE_STATUSES.includes(reservation.status)) {
      throw new ConflictException(
        'Solo hay cuenta después del check-in del huésped',
      );
    }

    const [changes, consumptions] = await Promise.all([
      this.roomChanges.find({
        where: { reservationId },
        relations: { fromRoom: true, toRoom: true },
        order: { id: 'ASC' },
      }),
      this.consumptions.findByReservation(reservationId),
    ]);

    return buildBill(reservation, changes, consumptions);
  }
}