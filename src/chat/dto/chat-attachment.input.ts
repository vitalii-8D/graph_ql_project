import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsNotEmpty, IsString, IsUrl, Max, MaxLength, Min } from 'class-validator';

import { MAX_SIZE_BYTES_BY_PURPOSE } from '../../storage/constants/common';
import { UploadPurpose } from '../../storage/enums/common';

@InputType()
export class ChatAttachmentInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  key: string;

  @Field()
  @IsUrl()
  url: string;

  @Field()
  @IsString()
  @MaxLength(255)
  originalFileName: string;

  // Any content type is accepted - chat attachments aren't restricted to images.
  @Field()
  @IsString()
  @IsNotEmpty()
  mimeType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(MAX_SIZE_BYTES_BY_PURPOSE[UploadPurpose.CHAT_ATTACHMENT])
  sizeBytes: number;
}
