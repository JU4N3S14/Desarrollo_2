/**
 * Punto de extensión para el módulo de Reservas (RF-02/RF-03).
 *
 * El catálogo y la disponibilidad necesitan saber qué habitaciones ya están
 * ocupadas en un rango de fechas. Mientras no exista el módulo de reservas se
 * usa NoReservationsOccupancy (ninguna ocupada). Cuando exista, Reservas debe
 * reemplazar el proveedor del token ROOM_OCCUPANCY en AvailabilityModule, p. ej.:
 *
 *   { provide: ROOM_OCCUPANCY, useExisting: ReservationsService }
 */
export const ROOM_OCCUPANCY = Symbol('ROOM_OCCUPANCY');

/** Estancia de una habitación: entra el día `checkIn` y sale el día `checkOut`. */
export interface OccupiedRange {
  roomId: number;
  /** YYYY-MM-DD, primera noche ocupada. */
  checkIn: string;
  /** YYYY-MM-DD, día de salida: la noche de ese día queda libre. */
  checkOut: string;
}

export interface RoomOccupancy {
  /**
   * Ids de las habitaciones con una reserva activa que se cruza con
   * [checkIn, checkOut). Las fechas van en formato YYYY-MM-DD; checkOut es
   * el día de salida, que queda libre para otra llegada.
   */
  findOccupiedRoomIds(checkIn: string, checkOut: string): Promise<number[]>;

  /**
   * Estancias activas que se cruzan con [from, to), una por reserva, con sus
   * fechas reales (no recortadas). Sirve para armar el calendario de ocupación.
   */
  findOccupiedRanges(from: string, to: string): Promise<OccupiedRange[]>;
}

export class NoReservationsOccupancy implements RoomOccupancy {
  findOccupiedRoomIds(): Promise<number[]> {
    return Promise.resolve([]);
  }

  findOccupiedRanges(): Promise<OccupiedRange[]> {
    return Promise.resolve([]);
  }
}
