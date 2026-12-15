import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { Auth } from '../auth/auth.decorators';
import { STAFF_ROLES } from '../auth/role.enum';
import { RestockDto } from './dto/restock.dto';
import { SetRoomStockDto } from './dto/set-room-stock.dto';
import { StockService } from './stock.service';

@Controller('stock')
export class StockController {
  constructor(private readonly service: StockService) {}

  @Get('alerts')
  @Auth(...STAFF_ROLES)
  findAlerts() {
    return this.service.findAlerts();
  }

  @Get('rooms/:roomId')
  @Auth(...STAFF_ROLES)
  findRoomStock(@Param('roomId', ParseIntPipe) roomId: number) {
    return this.service.findRoomStock(roomId);
  }

  @Put('rooms/:roomId/items/:itemId')
  @Auth(...STAFF_ROLES)
  setRoomStock(
    @Param('roomId', ParseIntPipe) roomId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: SetRoomStockDto,
  ) {
    return this.service.setRoomStock(roomId, itemId, dto);
  }

  @Post('rooms/:roomId/items/:itemId/restock')
  @Auth(...STAFF_ROLES)
  restock(
    @Param('roomId', ParseIntPipe) roomId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: RestockDto,
  ) {
    return this.service.restock(roomId, itemId, dto.amount);
  }
}