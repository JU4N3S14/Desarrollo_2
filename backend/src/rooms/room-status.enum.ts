/** Estado operativo de una habitación (RF-04). */
export enum RoomStatus {
  AVAILABLE = 'available',
  OCCUPIED = 'occupied',
  CLEANING = 'cleaning',
  MAINTENANCE = 'maintenance',
}

/** Estados en los que una habitación NO se puede reservar. */
export const NON_BOOKABLE_STATUSES: readonly RoomStatus[] = [
  RoomStatus.MAINTENANCE,
];
