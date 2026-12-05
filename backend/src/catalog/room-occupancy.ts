/**
 * Punto de extensión para el módulo de Reservas (RF-02/RF-03).
 *
 * El catálogo necesita saber qué habitaciones ya están ocupadas en un rango
 * de fechas. Mientras no exista el módulo de reservas se usa
 * NoReservationsOccupancy (ninguna ocupada). Cuando exista, Reservas debe
 * registrar su propia implementación con el token ROOM_OCCUPANCY en
 * CatalogModule, p. ej.:
 *
 *   { provide: ROOM_OCCUPANCY, useExisting: ReservationsService }
 */
export const ROOM_OCCUPANCY = Symbol('ROOM_OCCUPANCY');

export interface RoomOccupancy {
  /**
   * Ids de las habitaciones con una reserva activa que se cruza con
   * [checkIn, checkOut). Las fechas van en formato YYYY-MM-DD; checkOut es
   * el día de salida, que queda libre para otra llegada.
   */
  findOccupiedRoomIds(checkIn: string, checkOut: string): Promise<number[]>;
}

export class NoReservationsOccupancy implements RoomOccupancy {
  findOccupiedRoomIds(): Promise<number[]> {
    return Promise.resolve([]);
  }
}
