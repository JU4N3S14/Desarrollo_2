import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';

/** Filtros del catálogo (RF-01): fechas, huéspedes, tipo y precio. */
export class CatalogQueryDto {
  /** Fecha de llegada, YYYY-MM-DD. */
  @IsOptional()
  @IsDateString({ strict: true })
  checkIn?: string;

  /** Fecha de salida, YYYY-MM-DD. */
  @IsOptional()
  @IsDateString({ strict: true })
  checkOut?: string;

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

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;
}
