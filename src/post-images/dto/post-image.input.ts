import { InputType, Field, Int } from '@nestjs/graphql';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { ALLOWED_IMAGE_MIME_TYPES, MAX_SIZE_BYTES_BY_PURPOSE } from '../../storage/constants/common';
import { UploadPurpose } from '../../storage/enums/common';

@InputType()
export class PostImageInput {
  @Field()
  @IsString()
  key: string;

  @Field()
  @IsString()
  @MaxLength(255)
  originalFileName: string;

  @Field()
  @IsIn(ALLOWED_IMAGE_MIME_TYPES)
  mimeType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(MAX_SIZE_BYTES_BY_PURPOSE[UploadPurpose.POST_IMAGE])
  sizeBytes: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  altText?: string;
}
