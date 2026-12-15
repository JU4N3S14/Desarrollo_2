import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Auth } from '../auth/auth.decorators';
import { Role, STAFF_ROLES } from '../auth/role.enum';
import { CreateSupplyItemDto } from './dto/create-supply-item.dto';
import { UpdateSupplyItemDto } from './dto/update-supply-item.dto';
import { StockService } from './stock.service';

@Controller('supply-items')
export class SupplyItemsController {
  constructor(private readonly service: StockService) {}

  @Post()
  @Auth(Role.ADMIN)
  create(@Body() dto: CreateSupplyItemDto) {
    return this.service.createItem(dto);
  }

  @Get()
  @Auth(...STAFF_ROLES)
  findAll() {
    return this.service.findItems();
  }

  @Patch(':id')
  @Auth(Role.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSupplyItemDto,
  ) {
    return this.service.updateItem(id, dto);
  }
}