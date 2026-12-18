import { UploadPurpose } from '../enums/common';

export const S3_CLIENT = Symbol('S3_CLIENT');

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// Single source of truth for per-purpose size limits: enforced at presign time (and bound into the
// signed URL) and re-verified at attach time. Chat attachments accept arbitrary file types, so
// unlike images they're capped by size only.
export const MAX_SIZE_BYTES_BY_PURPOSE: Record<UploadPurpose, number> = {
  [UploadPurpose.POST_IMAGE]: 5 * 1024 * 1024, // 5MB
  [UploadPurpose.USER_AVATAR]: 5 * 1024 * 1024, // 5MB
  [UploadPurpose.CHAT_ATTACHMENT]: 25 * 1024 * 1024, // 25MB
};

export const UPLOAD_KEY_PREFIX: Record<UploadPurpose, string> = {
  [UploadPurpose.POST_IMAGE]: 'posts',
  [UploadPurpose.USER_AVATAR]: 'avatars',
  [UploadPurpose.CHAT_ATTACHMENT]: 'chat-attachments',
};

// null means any content type is accepted for that purpose (validated against size only).
export const ALLOWED_MIME_TYPES_BY_PURPOSE: Record<UploadPurpose, string[] | null> = {
  [UploadPurpose.POST_IMAGE]: ALLOWED_IMAGE_MIME_TYPES,
  [UploadPurpose.USER_AVATAR]: ALLOWED_IMAGE_MIME_TYPES,
  [UploadPurpose.CHAT_ATTACHMENT]: null,
};
