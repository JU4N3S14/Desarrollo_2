import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  FindOptionsWhere,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  In,
  Repository,
} from 'typeorm';
import { RoomType } from '../room-types/room-type.entity';
import { Room } from '../rooms/room.entity';
import { NON_BOOKABLE_STATUSES } from '../rooms/room-status.enum';
import { CatalogQueryDto } from './dto/catalog-query.dto';
import { ROOM_OCCUPANCY, type RoomOccupancy } from './room-occupancy';

/** Zona horaria del hotel, para saber qué día es "hoy". */
export const HOTEL_TIME_ZONE = 'America/Bogota';

export interface CatalogItem extends RoomType {
  /** Habitaciones de este tipo que se pueden reservar (en las fechas pedidas). */
  availableRooms: number;
  /** Noches del rango pedido, o null si no se enviaron fechas. */
  nights: number | null;
}

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(RoomType)
    private readonly roomTypes: Repository<RoomType>,
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
    @Inject(ROOM_OCCUPANCY)
    private readonly occupancy: RoomOccupancy,
  ) {}

  async search(
    query: CatalogQueryDto,
    today = todayIn(HOTEL_TIME_ZONE),
  ): Promise<CatalogItem[]> {
    const nights = this.validate(query, today);

    const types = await this.roomTypes.find({
      where: this.typeFilter(query),
      order: { pricePerNight: 'ASC' },
    });
    if (types.length === 0) return [];

    const occupied = nights
      ? await this.occupancy.findOccupiedRoomIds(
          query.checkIn!,
          query.checkOut!,
        )
      : [];

    const bookable = await this.rooms.find({
      select: { id: true, roomTypeId: true },
      where: {
        roomTypeId: In(types.map((t) => t.id)),
        status: Not(In([...NON_BOOKABLE_STATUSES])),
      },
    });

    const occupiedSet = new Set(occupied);
    const countByType = new Map<number, number>();
    for (const room of bookable) {
      if (occupiedSet.has(room.id)) continue;
      countByType.set(
        room.roomTypeId,
        (countByType.get(room.roomTypeId) ?? 0) + 1,
      );
    }

    const items = types.map((t) => ({
      ...t,
      availableRooms: countByType.get(t.id) ?? 0,
      nights,
    }));

    // Con fechas, solo se muestran los tipos que tienen al menos una libre.
    return nights ? items.filter((i) => i.availableRooms > 0) : items;
  }

  /** Valida los filtros y devuelve las noches del rango (o null sin fechas). */
  private validate(query: CatalogQueryDto, today: string): number | null {
    const { checkIn, checkOut, minPrice, maxPrice } = query;

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      throw new BadRequestException(
        'El precio mínimo no puede ser mayor que el máximo',
      );
    }

    if (!checkIn && !checkOut) return null;
    if (!checkIn || !checkOut) {
      throw new BadRequestException(
        'Debe enviar fecha de llegada y de salida, o ninguna',
      );
    }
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
    return nights;
  }

  private typeFilter(query: CatalogQueryDto): FindOptionsWhere<RoomType> {
    const where: FindOptionsWhere<RoomType> = {};
    if (query.roomTypeId) where.id = query.roomTypeId;
    if (query.guests) where.capacity = MoreThanOrEqual(query.guests);

    const { minPrice, maxPrice } = query;
    if (minPrice !== undefined && maxPrice !== undefined) {
      where.pricePerNight = Between(minPrice, maxPrice);
    } else if (minPrice !== undefined) {
      where.pricePerNight = MoreThanOrEqual(minPrice);
    } else if (maxPrice !== undefined) {
      where.pricePerNight = LessThanOrEqual(maxPrice);
    }
    return where;
  }
}

/** Días entre dos fechas YYYY-MM-DD (b − a). */
export function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Fecha de hoy (YYYY-MM-DD) en la zona horaria indicada. */
export function todayIn(timeZone: string, now = new Date()): string {
  // en-CA formatea como YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
}
