import { Controller, Get, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto } from './dto/catalog-query.dto';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly service: CatalogService) {}

  /**
   * GET /catalog?checkIn=2026-12-20&checkOut=2026-12-23&guests=2&roomTypeId=1&minPrice=0&maxPrice=300000
   * Todos los filtros son opcionales.
   */
  @Get()
  search(@Query() query: CatalogQueryDto) {
    return this.service.search(query);
  }
}
