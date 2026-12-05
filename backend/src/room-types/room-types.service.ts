import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';
import { UpdateRoomTypeDto } from './dto/update-room-type.dto';
import { RoomType } from './room-type.entity';

@Injectable()
export class RoomTypesService {
  constructor(
    @InjectRepository(RoomType)
    private readonly repo: Repository<RoomType>,
  ) {}

  create(dto: CreateRoomTypeDto) {
    return this.repo.save(this.repo.create(dto));
  }

  findAll() {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number) {
    const roomType = await this.repo.findOneBy({ id });
    if (!roomType) {
      throw new NotFoundException(`El tipo de habitación ${id} no existe`);
    }
    return roomType;
  }

  async update(id: number, dto: UpdateRoomTypeDto) {
    const roomType = await this.findOne(id);
    Object.assign(roomType, dto);
    return this.repo.save(roomType);
  }

  async remove(id: number) {
    const roomType = await this.findOne(id);
    await this.repo.remove(roomType);
  }
}