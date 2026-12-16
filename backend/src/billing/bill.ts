import { daysBetween } from '../catalog/catalog.service';
import { ReservationStatus } from '../reservations/reservation-status.enum';
import { Reservation } from '../reservations/reservation.entity';
import { RoomChange } from '../reservations/room-change.entity';
import { MinibarConsumption } from '../stock/minibar-consumption.entity';

/** Cuenta de una estadía. Todos los valores van en COP. */
export interface Bill {
  reservationId: number;
  code: string;
  guestName: string;
  guestEmail: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  
  /** Habitación en la que está (o terminó) el huésped. */
  roomNumber: string;
  /** false mientras el huésped siga en el hotel: todavía puede cambiar. */
  isFinal: boolean;
  lodging: { roomNumber: string; amount: number };
  roomChanges: {
    date: string;
    fromRoom: string;
    toRoom: string;
    reason: string;
    amount: number;
  }[];
  consumptions: {
    name: string;
    quantity: number;
    unitPrice: number;
    amount: number;
  }[];
  lodgingTotal: number;
  consumptionsTotal: number;
  total: number;
}

/** Arma la cuenta a partir de la reserva, sus cambios y sus consumos. */
export function buildBill(
  reservation: Reservation,
  changes: RoomChange[],
  consumptions: MinibarConsumption[],
): Bill {
  const roomChanges = changes.map((change) => ({
    date: change.effectiveDate,
    fromRoom: change.fromRoom.number,
    toRoom: change.toRoom.number,
    reason: change.reason,
    amount: change.priceDifference,
  }));
  const consumptionLines = consumptions.map((consumption) => ({
    name: consumption.item.name,
    quantity: consumption.quantity,
    unitPrice: consumption.unitPrice,
    amount: consumption.quantity * consumption.unitPrice,
  }));

    // El total de la reserva ya incluye los cambios: se restan para mostrar
  // cuánto costaba la estadía antes de moverse de habitación.
  const changesTotal = sumAmounts(roomChanges);
  const consumptionsTotal = sumAmounts(consumptionLines);

  return {
    reservationId: reservation.id,
    code: reservation.code,
    guestName: reservation.guestName,
    guestEmail: reservation.guestEmail,
    checkIn: reservation.checkIn,
    checkOut: reservation.checkOut,
    nights: daysBetween(reservation.checkIn, reservation.checkOut),
    roomNumber: reservation.room.number,
    isFinal: reservation.status === ReservationStatus.COMPLETED,
    lodging: {
      roomNumber: roomChanges[0]?.fromRoom ?? reservation.room.number,
      amount: reservation.total - changesTotal,
    },
    roomChanges,
    consumptions: consumptionLines,
    lodgingTotal: reservation.total,
    consumptionsTotal,
    total: reservation.total + consumptionsTotal,
  };
}

function sumAmounts(lines: { amount: number }[]): number {
  return lines.reduce((sum, line) => sum + line.amount, 0);
}