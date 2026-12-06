import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, QueryFailedError, Repository } from 'typeorm';
import { RoomType } from '../room-types/room-type.entity';
import { CreateRoomDto } from './dto/create-room.dto';
import { QueryRoomsDto } from './dto/query-rooms.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { Room } from './room.entity';
import { NON_BOOKABLE_STATUSES, RoomStatus } from './room-status.enum';

/** Código de PostgreSQL para violación de restricción UNIQUE. */
const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class RoomsService {
  constructor(
    @InjectRepository(Room)
    private readonly repo: Repository<Room>,
    @InjectRepository(RoomType)
    private readonly roomTypes: Repository<RoomType>,
  ) {}

  async create(dto: CreateRoomDto) {
    await this.ensureRoomTypeExists(dto.roomTypeId);
    return this.saveOrConflict(this.repo.create(dto));
  }

  findAll(query: QueryRoomsDto = {}) {
    // TypeORM 1.x rechaza valores undefined en el where: solo se agregan los filtros enviados.
    const where: FindOptionsWhere<Room> = {};
    if (query.status) where.status = query.status;
    if (query.roomTypeId) where.roomTypeId = query.roomTypeId;
    return this.repo.find({ where, order: { number: 'ASC' } });
  }

  async findOne(id: number) {
    const room = await this.repo.findOneBy({ id });
    if (!room) {
      throw new NotFoundException(`La habitación ${id} no existe`);
    }
    return room;
  }

  async update(id: number, dto: UpdateRoomDto) {
    const room = await this.findOne(id);
    if (dto.roomTypeId !== undefined && dto.roomTypeId !== room.roomTypeId) {
      await this.ensureRoomTypeExists(dto.roomTypeId);
      // Se quita la relación cargada para que TypeORM use el nuevo roomTypeId.
      delete (room as Partial<Room>).roomType;
    }
    Object.assign(room, dto);
    await this.saveOrConflict(room);
    return this.findOne(id);
  }

  async updateStatus(id: number, status: RoomStatus) {
    const room = await this.findOne(id);
    room.status = status;
    return this.repo.save(room);
  }

  async remove(id: number) {
    const room = await this.findOne(id);
    await this.repo.remove(room);
  }

  /** Indica si una habitación se puede reservar según su estado operativo. */
  isBookable(room: Pick<Room, 'status'>): boolean {
    return !NON_BOOKABLE_STATUSES.includes(room.status);
  }

  /**
   * Para el módulo de reservas: devuelve la habitación o lanza 422 si está
   * en mantenimiento (RF-04: "en mantenimiento no se puede reservar").
   */
  async assertBookable(id: number) {
    const room = await this.findOne(id);
    if (!this.isBookable(room)) {
      throw new UnprocessableEntityException(
        `La habitación ${room.number} está en mantenimiento y no se puede reservar`,
      );
    }
    return room;
  }

  private async ensureRoomTypeExists(roomTypeId: number) {
    const exists = await this.roomTypes.existsBy({ id: roomTypeId });
    if (!exists) {
      throw new NotFoundException(
        `El tipo de habitación ${roomTypeId} no existe`,
      );
    }
  }

  private async saveOrConflict(room: Room) {
    try {
      return await this.repo.save(room);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === PG_UNIQUE_VIOLATION
      ) {
        throw new ConflictException(
          `Ya existe una habitación con el número ${room.number}`,
        );
      }
      throw error;
    }
  }
}
