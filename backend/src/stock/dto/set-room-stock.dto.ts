import { IsInt, IsOptional, Min } from 'class-validator';

export class SetRoomStockDto {
  @IsInt()
  @Min(0)
  quantity: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  minQuantity?: number;
}