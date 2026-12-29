import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateStoryDto {
  @IsString() @MinLength(1) @MaxLength(180) title!: string;
  @IsString() @MinLength(1) @MaxLength(12000) body!: string;
  @IsString() @MinLength(1) @MaxLength(80) category!: string;
  @IsOptional() @IsIn(['PUBLIC', 'COMMUNITY', 'PRIVATE']) visibility?: string;
  @IsOptional() @IsBoolean() anonymous?: boolean;
}

export class CreateCommentDto {
  @IsString() @MinLength(1) @MaxLength(3000) body!: string;
}

export class CreateReportDto {
  @IsOptional() @IsString() storyId?: string;
  @IsString() @MinLength(1) @MaxLength(160) reason!: string;
  @IsOptional() @IsString() @MaxLength(3000) details?: string;
}
