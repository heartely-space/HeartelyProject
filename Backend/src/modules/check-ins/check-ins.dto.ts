import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCheckInDto {
  @IsString()
  @IsIn(['LOW', 'MEDIUM', 'HIGH', 'low', 'medium', 'high', '1', '2', '3', '4', '5'])
  connectionLevel!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
