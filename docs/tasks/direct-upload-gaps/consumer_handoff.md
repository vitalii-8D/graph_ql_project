---
title: direct-upload-gaps — consumer handoff
version: 1.0.0
updated: 2026-12-03
inputs:
  - docs/tasks/direct-upload-gaps/001_dfa_presign_size_bound.md@sha256:54d63c03429f
  - feat/direct-upload-gaps (base feat/direct-upload-gaps@db845f7; uncommitted)
---

# Direct upload gaps — consumer handoff

The FE can send the file size at presign so the server rejects oversize files early and S3 enforces the exact length.

## Auth

`generateUploadUrl` needs a bearer token (unchanged).

## Operations

### generateUploadUrl

```graphql
mutation ($input: GenerateUploadUrlInput!) {
  generateUploadUrl(input: $input) { uploadUrl publicUrl key }
}
# input: { purpose, fileName, contentType, sizeBytes: Int (optional, positive) }
```

- Send `sizeBytes = file.size` and PUT a body of exactly that length; otherwise S3 answers 403 SignatureDoesNotMatch.
- PUT `Content-Type` must equal the `contentType` sent to presign exactly (now signed); mismatch gives S3 403.
- Limits: 5 MB POST_IMAGE / USER_AVATAR, 25 MB CHAT_ATTACHMENT.
- Over limit: 400, `errors[0].extensions.originalError.error === 'FILE_TOO_LARGE'`.
- `sizeBytes` of 0/negative: standard validation 400. Omitted: unbound URL as before (expected to become required later).
