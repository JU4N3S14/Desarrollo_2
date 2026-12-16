import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  StreamableFile,
} from '@nestjs/common';
import { Auth } from '../auth/auth.decorators';
import { STAFF_ROLES } from '../auth/role.enum';
import { renderBillPdf } from './bill-pdf';
import { BillingService } from './billing.service';

@Controller('reservations/:id/bill')
@Auth(...STAFF_ROLES)
export class BillingController {
  constructor(private readonly service: BillingService) {}

  /** GET /reservations/:id/bill: la cuenta en JSON (solo personal). */
  @Get()
  getBill(@Param('id', ParseIntPipe) id: number) {
    return this.service.getBill(id);
  }

  /** GET /reservations/:id/bill/pdf: la misma cuenta para descargar. */
  @Get('pdf')
  async getBillPdf(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<StreamableFile> {
    const bill = await this.service.getBill(id);
    const pdf = await renderBillPdf(bill);

    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="cuenta-${bill.code}.pdf"`,
      length: pdf.length,
    });
  }
}