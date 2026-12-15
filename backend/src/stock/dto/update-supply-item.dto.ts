import { IsNumber, IsOptional, IsPositive, IsString, Length } from 'class-validator';

export class UpdateSupplyItemDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  unitPrice?: number;
}