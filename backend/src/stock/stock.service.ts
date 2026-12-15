import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Room } from '../rooms/room.entity';
import { CreateSupplyItemDto } from './dto/create-supply-item.dto';
import { SetRoomStockDto } from './dto/set-room-stock.dto';
import { UpdateSupplyItemDto } from './dto/update-supply-item.dto';
import { RoomStock } from './room-stock.entity';
import { SupplyCategory } from './supply-category.enum';
import { SupplyItem } from './supply-item.entity';

@Injectable()
export class StockService {
  constructor(
    @InjectRepository(SupplyItem)
    private readonly items: Repository<SupplyItem>,
    @InjectRepository(RoomStock)
    private readonly stock: Repository<RoomStock>,
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
  ) {}

  // ---------- Catálogo de artículos ----------

  async createItem(dto: CreateSupplyItemDto) {
    const isMinibar = dto.category === SupplyCategory.MINIBAR;
    try {
      return await this.items.save(
        this.items.create({
          name: dto.name,
          category: dto.category,
          unitPrice: isMinibar ? (dto.unitPrice ?? null) : null,
        }),
      );
    } catch (error) {
      throw this.translateError(error);
    }
  }

  findItems() {
    return this.items.find({ order: { name: 'ASC' } });
  }

  async updateItem(id: number, dto: UpdateSupplyItemDto) {
    const item = await this.items.findOneBy({ id });
    if (!item) {
      throw new NotFoundException(`El artículo ${id} no existe`);
    }
    Object.assign(item, dto);
    try {
      return await this.items.save(item);
    } catch (error) {
      throw this.translateError(error);
    }
  }

  // ---------- Existencias por habitación ----------

  async findRoomStock(roomId: number) {
    await this.ensureRoom(roomId);
    return this.stock.find({ where: { roomId }, order: { id: 'ASC' } });
  }

  async setRoomStock(roomId: number, itemId: number, dto: SetRoomStockDto) {
    await this.ensureRoom(roomId);
    if (!(await this.items.existsBy({ id: itemId }))) {
      throw new NotFoundException(`El artículo ${itemId} no existe`);
    }
    const row =
      (await this.stock.findOneBy({ roomId, itemId })) ??
      this.stock.create({ roomId, itemId });
    row.quantity = dto.quantity;
    if (dto.minQuantity !== undefined) {
      row.minQuantity = dto.minQuantity;
    }
    await this.stock.save(row);
    return this.stock.findOneByOrFail({ roomId, itemId });
  }

  async restock(roomId: number, itemId: number, amount: number) {
    const result = await this.stock.increment(
      { roomId, itemId },
      'quantity',
      amount,
    );
    if (!result.affected) {
      throw new NotFoundException(
        'Esa habitación no tiene ese artículo en su dotación',
      );
    }
    return this.stock.findOneByOrFail({ roomId, itemId });
  }

  /** Artículos que se están acabando: quedan igual o menos que el mínimo. */
  findAlerts() {
    return this.stock
      .createQueryBuilder('stock')
      .innerJoinAndSelect('stock.item', 'item')
      .innerJoinAndSelect('stock.room', 'room')
      .where('stock.quantity <= stock.minQuantity')
      .orderBy('room.number', 'ASC')
      .addOrderBy('item.name', 'ASC')
      .getMany();
  }

  // ---------- Auxiliares ----------

  private async ensureRoom(roomId: number) {
    if (!(await this.rooms.existsBy({ id: roomId }))) {
      throw new NotFoundException(`La habitación ${roomId} no existe`);
    }
  }

  private translateError(error: unknown) {
    const code = (error as { driverError?: { code?: string } }).driverError
      ?.code;
    if (error instanceof QueryFailedError && code === '23505') {
      return new ConflictException('Ya existe un artículo con ese nombre');
    }
    return error;
  }
}