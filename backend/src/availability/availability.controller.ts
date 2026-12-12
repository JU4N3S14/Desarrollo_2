import { Controller, Get, Query } from '@nestjs/common';
import { Auth } from '../auth/auth.decorators';
import { STAFF_ROLES } from '../auth/role.enum';
import { AvailabilityService } from './availability.service';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import { CalendarQueryDto } from './dto/calendar-query.dto';

@Controller('availability')
export class AvailabilityController {
  constructor(private readonly service: AvailabilityService) {}

  /** GET /availability?checkIn=2026-12-20&checkOut=2026-12-23&guests=2&roomTypeId=1 */
  @Get()
  findFree(@Query() query: AvailabilityQueryDto) {
    return this.service.findFree(query);
  }

  /** GET /availability/calendar?month=2026-12, solo para recepción y administración. */
  @Get('calendar')
  @Auth(...STAFF_ROLES)
  calendar(@Query() query: CalendarQueryDto) {
    return this.service.calendar(query.month);
  }
}
