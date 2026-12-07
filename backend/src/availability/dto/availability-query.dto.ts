import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';

/** Habitaciones libres en un rango de fechas (RF-02). */
export class AvailabilityQueryDto {
  /** Fecha de llegada, YYYY-MM-DD. */
  @IsDateString({ strict: true })
  checkIn: string;

  /** Fecha de salida, YYYY-MM-DD. */
  @IsDateString({ strict: true })
  checkOut: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  guests?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  roomTypeId?: number;
}
