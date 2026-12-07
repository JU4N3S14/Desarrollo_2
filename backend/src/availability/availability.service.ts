import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import {
  daysBetween,
  HOTEL_TIME_ZONE,
  todayIn,
} from '../catalog/catalog.service';
import { ROOM_OCCUPANCY, type RoomOccupancy } from '../catalog/room-occupancy';
import { Room } from '../rooms/room.entity';
import { NON_BOOKABLE_STATUSES, RoomStatus } from '../rooms/room-status.enum';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import {
  daysOfMonth,
  firstDayOfNextMonth,
  occupiedDaysInMonth,
} from './dates';

export interface FreeRoom {
  id: number;
  number: string;
  floor: number;
  status: RoomStatus;
  roomType: {
    id: number;
    name: string;
    capacity: number;
    pricePerNight: number;
  };
}

export interface FreeRoomsResult {
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: FreeRoom[];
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

export interface CalendarResult {
  month: string;
  days: string[];
  rooms: CalendarRoom[];
  /** Habitaciones ocupadas por día, del total de habitaciones del hotel. */
  summary: { date: string; occupied: number; total: number }[];
}

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
    @Inject(ROOM_OCCUPANCY)
    private readonly occupancy: RoomOccupancy,
  ) {}

  /** Habitaciones libres y reservables en [checkIn, checkOut). */
  async findFree(
    query: AvailabilityQueryDto,
    today = todayIn(HOTEL_TIME_ZONE),
  ): Promise<FreeRoomsResult> {
    const { checkIn, checkOut, guests, roomTypeId } = query;
    if (checkIn < today) {
      throw new BadRequestException(
        'La fecha de llegada no puede estar en el pasado',
      );
    }
    const nights = daysBetween(checkIn, checkOut);
    if (nights < 1) {
      throw new BadRequestException(
        'La fecha de salida debe ser posterior a la de llegada',
      );
    }

    // TypeORM 1.x rechaza valores undefined en el where: solo se agregan los enviados.
    const where: Record<string, unknown> = {
      status: Not(In([...NON_BOOKABLE_STATUSES])),
    };
    if (roomTypeId) where.roomTypeId = roomTypeId;

    const [candidates, occupied] = await Promise.all([
      this.rooms.find({ where, order: { number: 'ASC' } }),
      this.occupancy.findOccupiedRoomIds(checkIn, checkOut),
    ]);
    const occupiedSet = new Set(occupied);

    const free = candidates
      .filter((r) => !occupiedSet.has(r.id))
      .filter((r) => !guests || r.roomType.capacity >= guests)
      .map(
        (r): FreeRoom => ({
          id: r.id,
          number: r.number,
          floor: r.floor,
          status: r.status,
          roomType: {
            id: r.roomType.id,
            name: r.roomType.name,
            capacity: r.roomType.capacity,
            pricePerNight: r.roomType.pricePerNight,
          },
        }),
      );

    return { checkIn, checkOut, nights, rooms: free };
  }

  /** Calendario de ocupación de un mes (YYYY-MM) para recepción. */
  async calendar(
    month = todayIn(HOTEL_TIME_ZONE).slice(0, 7),
  ): Promise<CalendarResult> {
    const days = daysOfMonth(month);
    const [rooms, ranges] = await Promise.all([
      this.rooms.find({ order: { number: 'ASC' } }),
      this.occupancy.findOccupiedRanges(days[0], firstDayOfNextMonth(month)),
    ]);

    const byRoom = new Map<number, Set<string>>();
    for (const range of ranges) {
      const set = byRoom.get(range.roomId) ?? new Set<string>();
      for (const d of occupiedDaysInMonth(days, range.checkIn, range.checkOut)) {
        set.add(d);
      }
      byRoom.set(range.roomId, set);
    }

    const calendarRooms = rooms.map(
      (r): CalendarRoom => ({
        id: r.id,
        number: r.number,
        floor: r.floor,
        status: r.status,
        roomTypeName: r.roomType.name,
        occupiedDays: days.filter((d) => byRoom.get(r.id)?.has(d)),
      }),
    );

    const summary = days.map((date) => ({
      date,
      occupied: calendarRooms.filter((r) => r.occupiedDays.includes(date))
        .length,
      total: calendarRooms.length,
    }));

    return { month, days, rooms: calendarRooms, summary };
  }
}
