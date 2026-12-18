---
title: direct-upload-gaps — impact summary
version: 1.0.0
updated: 2026-12-03
inputs:
  - docs/tasks/direct-upload-gaps/001_dfa_presign_size_bound.md@sha256:54d63c03429f
  - feat/direct-upload-gaps (base feat/direct-upload-gaps@db845f7; uncommitted)
---

# Direct upload gaps — impact summary

Actual impact from the final diff (10 modified source files + CLAUDE.md + schema.gql, uncommitted).

## Impacted modules

| Module | Change | AC |
|---|---|---|
| `storage/constants/common.ts` | `MAX_SIZE_BYTES_BY_PURPOSE` replaces two old constants | AC4 |
| `storage/dto/generate-upload-url.input.ts` | optional `sizeBytes` (IsInt, IsPositive) | AC1 |
| `storage/storage.resolver.ts` | 400 `FILE_TOO_LARGE` check, forwards size | AC2 |
| `storage/storage.service.ts` | signed `ContentLength` + signed `content-type` | AC3 |
| `post-images`, `user-avatars`, `chat` services | attach-time verify reads the map | AC4 |
| `post-image.input.ts`, `user-avatar.input.ts`, `chat-attachment.input.ts` | `@Max` reads the map (not in DFA) | AC4 |
| `CLAUDE.md`, `schema.gql` | storage note; regenerated schema | — |

## Contract changes

| Kind | Name | Added / changed / removed | Breaking? |
|---|---|---|---|
| GraphQL input | `GenerateUploadUrlInput.sizeBytes: Int` | added (nullable) | no |
| Error | `FILE_TOO_LARGE` on `generateUploadUrl` | added | no |
| S3 PUT | `content-type` now signed | changed | PUT must send the exact presigned contentType |

## Database

none (no migration). Search index / cache / seeder: none.

## Configuration

none.

## Breaking changes

none for the API schema. Clients must already send the presigned `contentType` verbatim on the PUT (now enforced by S3).

## What to regress manually

No new automated tests were written. Existing tests: not run — user declined. Check by hand:

1. `generateUploadUrl` with `sizeBytes`=2000000 (POST_IMAGE): URL has `X-Amz-SignedHeaders=content-length;content-type;host`; PUT succeeds (V1, V9 against staging — also confirms the `x-amz-checksum-crc32` params don't break uploads, D9).
2. `sizeBytes` = 5MB+1 (avatar) / 25MB+1 (chat): 400, `extensions.originalError.error = FILE_TOO_LARGE`.
3. `sizeBytes` 0 / -1: validation error; omitted/null: unbound URL.
4. No bearer token: 401. `application/pdf` for POST_IMAGE: 400.
5. Attaching post image / avatar / chat attachment still verifies size.

## Deviations from design

| Planned (design) | Built (diff) | Why | Resolution |
|---|---|---|---|
| Update 3 attach services | also updated 3 attach DTOs using the removed constants | constants removal would not compile otherwise | accepted — documented here |
| V9 / D9 checksum conditional | not applied; not verified on a real bucket | needs staging | open — verify V9 |
