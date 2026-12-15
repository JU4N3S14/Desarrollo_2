import { IsInt, Min } from 'class-validator';

export class CreateConsumptionDto {
  @IsInt()
  @Min(1)
  reservationId: number;

  @IsInt()
  @Min(1)
  itemId: number;

  @IsInt()
  @Min(1)
  quantity: number;
}