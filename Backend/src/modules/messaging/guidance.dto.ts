import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
export class GuidanceDto {
  @IsString() @MinLength(1) @MaxLength(3000) message!: string;
  @IsString() @IsIn(['gentle', 'direct', 'empathetic', 'playful']) tone: string = 'gentle';
}
