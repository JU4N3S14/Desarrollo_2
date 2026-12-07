import { IsOptional, Matches } from 'class-validator';
import { MONTH_PATTERN } from '../dates';

/** Calendario mensual de ocupación (RF-02). */
export class CalendarQueryDto {
  /** Mes en formato YYYY-MM; si no se envía, el mes actual del hotel. */
  @IsOptional()
  @Matches(MONTH_PATTERN, { message: 'month debe tener el formato YYYY-MM' })
  month?: string;
}
