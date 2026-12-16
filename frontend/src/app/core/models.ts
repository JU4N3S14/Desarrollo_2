/** Tipos compartidos con la API del backend. */

export enum RoomStatus {
  Available = 'available',
  Occupied = 'occupied',
  Cleaning = 'cleaning',
  Maintenance = 'maintenance',
}

export const ROOM_STATUS_LABELS: Record<RoomStatus, string> = {
  [RoomStatus.Available]: 'Disponible',
  [RoomStatus.Occupied]: 'Ocupada',
  [RoomStatus.Cleaning]: 'En limpieza',
  [RoomStatus.Maintenance]: 'En mantenimiento',
};

export const ROOM_STATUSES = Object.values(RoomStatus);

export interface RoomType {
  id: number;
  name: string;
  description: string | null;
  capacity: number;
  pricePerNight: number;
  amenities: string[];
  images: string[];
}

export type RoomTypeInput = Omit<RoomType, 'id'>;

export interface Room {
  id: number;
  number: string;
  floor: number;
  status: RoomStatus;
  roomTypeId: number;
  roomType: RoomType;
}

export interface RoomInput {
  number: string;
  floor: number;
  roomTypeId: number;
  status?: RoomStatus;
}

export interface CatalogItem extends RoomType {
  availableRooms: number;
  nights: number | null;
}

export interface CatalogFilters {
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  roomTypeId?: number;
  minPrice?: number;
  maxPrice?: number;
}

/** Disponibilidad (RF-02). */
export interface FreeRoom {
  id: number;
  number: string;
  floor: number;
  status: RoomStatus;
  roomType: Pick<RoomType, 'id' | 'name' | 'capacity' | 'pricePerNight'>;
}

export interface FreeRoomsResult {
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: FreeRoom[];
}

export interface AvailabilityFilters {
  checkIn: string;
  checkOut: string;
  guests?: number;
  roomTypeId?: number;
}

export interface CalendarRoom {
  id: number;
  number: string;
  floor: number;
  status: RoomStatus;
  roomTypeName: string;
  /** Días del mes (YYYY-MM-DD) en que la habitación está reservada. */
  occupiedDays: string[];
}

export interface CalendarDaySummary {
  date: string;
  occupied: number;
  total: number;
}

export interface OccupancyCalendar {
  month: string;
  days: string[];
  rooms: CalendarRoom[];
  summary: CalendarDaySummary[];
}

/** Reservas (RF-03). */
export enum ReservationStatus {
  Pending = 'pending',
  Confirmed = 'confirmed',
  InProgress = 'in_progress',
  Completed = 'completed',
  Cancelled = 'cancelled',
}

export interface ReservationInput {
  roomId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  guestName: string;
  guestEmail: string;
}

export interface Reservation extends ReservationInput {
  id: number;
  /** Código visible para el huésped, p. ej. "HB-7K3M9QXA". */
  code: string;
  status: ReservationStatus;
  /** Total en COP calculado por el backend (incluye temporada alta). */
  total: number;
  cancellationFee: number;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Versión que corre en el servidor (GET /version). */
export interface VersionInfo {
  version: string;
  commit: string;
  environment: string;
  startedAt: string;
}

/** Sesión del personal del hotel. */
export enum Role {
  Admin = 'admin',
  Receptionist = 'receptionist',
}

export const ROLE_LABELS: Record<Role, string> = {
  [Role.Admin]: 'Administrador',
  [Role.Receptionist]: 'Recepcionista',
};

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  [ReservationStatus.Pending]: 'Pendiente',
  [ReservationStatus.Confirmed]: 'Confirmada',
  [ReservationStatus.InProgress]: 'En curso',
  [ReservationStatus.Completed]: 'Finalizada',
  [ReservationStatus.Cancelled]: 'Cancelada',
};

/** Panel del administrador. */
export interface DayOccupancy {
  date: string;
  occupied: number;
  total: number;
}

export interface RecentReservation {
  id: number;
  code: string;
  guestName: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  status: ReservationStatus;
  total: number;
}

export interface DashboardSummary {
  date: string;
  month: string;
  rooms: { total: number; byStatus: Record<RoomStatus, number> };
  occupancy: { occupied: number; total: number; rate: number; days: DayOccupancy[] };
  reservations: {
    arrivalsToday: number;
    departuresToday: number;
    active: number;
    createdThisMonth: number;
    cancelledThisMonth: number;
  };
  revenue: { month: number; previousMonth: number; cancellationFees: number };
  recent: RecentReservation[];
}

/** Dotación y minibar (RF-05). */
export enum SupplyCategory {
  Minibar = 'minibar',
  Linen = 'linen',
  Kit = 'kit',
}

export const SUPPLY_CATEGORY_LABELS: Record<SupplyCategory, string> = {
  [SupplyCategory.Minibar]: 'Minibar',
  [SupplyCategory.Linen]: 'Lencería',
  [SupplyCategory.Kit]: 'Kit de aseo',
};

export interface SupplyItem {
  id: number;
  name: string;
  category: SupplyCategory;
  unitPrice: number | null;
}

export interface RoomStock {
  id: number;
  roomId: number;
  itemId: number;
  item: SupplyItem;
  quantity: number;
  minQuantity: number;
}

/** Existencia baja: incluye la habitación a la que pertenece. */
export interface StockAlert extends RoomStock {
  room: Pick<Room, 'id' | 'number' | 'floor'>;
}

export interface RoomStockInput {
  quantity: number;
  minQuantity?: number;
}

/** Reserva como la ve el personal: con su habitación y las horas de llegada y salida. */
export interface StaffReservation extends Reservation {
  room: Pick<Room, 'id' | 'number'>;
  checkedInAt: string | null;
  checkedOutAt: string | null;
}

/** Cuenta de una estadía (GET /reservations/:id/bill). Valores en COP. */
export interface Bill {
  reservationId: number;
  code: string;
  guestName: string;
  guestEmail: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  roomNumber: string;
  isFinal: boolean;
  lodging: { roomNumber: string; amount: number };
  roomChanges: {
    date: string;
    fromRoom: string;
    toRoom: string;
    reason: string;
    amount: number;
  }[];
  consumptions: { name: string; quantity: number; unitPrice: number; amount: number }[];
  lodgingTotal: number;
  consumptionsTotal: number;
  total: number;
}

/** Aviso que se muestra después de cada operación. */
export interface Notice {
  kind: 'ok' | 'error';
  text: string;
}