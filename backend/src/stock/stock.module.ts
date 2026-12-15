import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomStock } from './room-stock.entity';
import { SupplyItem } from './supply-item.entity';


@Module({
  imports: [TypeOrmModule.forFeature([SupplyItem, RoomStock])],
})
export class StockModule {}