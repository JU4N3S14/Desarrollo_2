import {
  IsEnum,
  IsNumber,
  IsPositive,
  IsString,
  Length,
  ValidateIf,
} from 'class-validator';
import { SupplyCategory } from '../supply-category.enum';

export class CreateSupplyItemDto {
  @IsString()
  @Length(2, 80)
  name: string;

  @IsEnum(SupplyCategory)
  category: SupplyCategory;

  // Solo el minibar tiene precio; para los demás artículos no se valida.
  @ValidateIf(
    (dto: CreateSupplyItemDto) => dto.category === SupplyCategory.MINIBAR,
  )
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  unitPrice?: number;
}