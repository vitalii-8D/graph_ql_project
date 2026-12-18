# Size-bound presigned upload URL (BR1)

- Date: 2026-12-03
- Source: `/home/vitalii/Desktop/Projects/react_pdp_project/docs/tasks/direct-upload-gaps/be_handoff.md` (BR1), cross-checked with the FE DFA `001_dfa_direct_upload_gaps.md` in the same folder
- Task name: `direct-upload-gaps`

## 1. Feature description

### 1.1. Why?

`generateUploadUrl` signs a `PutObjectCommand` with only `ContentType`. Nothing bounds the object size at upload time. The only size check is `StorageService.verifyUploadedObject` (HEAD), which runs when the key is attached (post image, avatar, chat message), so an oversize object can already sit in S3. The limits in `storage/constants/common.ts` are even commented "advisory (client-enforced)". The frontend is adding a client-side check, which is not a security boundary.

### 1.2. Goal

- `GenerateUploadUrlInput` accepts an optional `sizeBytes: Int`.
- When it is sent, presign rejects a value over the per-purpose limit with a `400 FILE_TOO_LARGE` before issuing a URL.
- When it is accepted, the returned PUT URL is bound to that exact size (signed `Content-Length`), so S3 itself rejects a body of a different length.
- Per-purpose limits have a single source of truth shared by presign and the three attach-time verifications.

### 1.3. Challenges / Risks

- **Optional field = partial closure.** A client that omits `sizeBytes` still gets an unbound URL. Attach-time `verifyUploadedObject` stays as the fallback until `sizeBytes` becomes required (follow-up, D2).
- **Exact bound, not a range.** A signed `Content-Length` means the PUT body must be exactly `sizeBytes`. The browser knows the file size, so this is fine, but a client that sends a different length than it declared gets a 403 from S3 (not a `FILE_TOO_LARGE`). The FE treats other 4xx as non-retryable.
- **Verified in this repo (SDK 3.1097):** with `ContentLength` set, `X-Amz-SignedHeaders` becomes `content-length;host`. Without it, it is `host` only.
- **Side finding A (decided, D8):** `content-type` is **not** in `X-Amz-SignedHeaders` today, so the handoff's assumption "S3 PUT must keep `Content-Type` equal to the presigned `contentType`" is not enforced by S3. This task signs it. The FE must then send exactly the presigned `contentType` string (including any `;charset`), otherwise S3 answers 403 `SignatureDoesNotMatch` (not retryable beyond the FE's one 403 retry).
- **Side finding B (decided, D9: verify on staging, fix only if needed):** the presigned URL carries `x-amz-checksum-crc32=AAAAAA==` (the CRC32 of an empty body) and `x-amz-sdk-checksum-algorithm=CRC32`. This is the SDK's default flexible-checksum behaviour for newer SDK versions. If S3 validates it against the real body, uploads would fail with a digest error. It must be checked against the real bucket before and after this change, because it decides whether the new signed URL works at all.
- A presigned URL signed with `Content-Length` also requires the client to send exactly that header. Browsers set it automatically for XHR/fetch bodies, so the FE needs no extra code.

## 2. Non-functional requirements

- **Security:** `generateUploadUrl` keeps `GqlAuthGuard`. `sizeBytes` is validated with class-validator (`@IsInt`, `@IsPositive`) and compared to a server-side per-purpose limit. The server never trusts a client-supplied limit, only a client-supplied size that it checks against its own limit. The existing MIME allow-list check is unchanged.
- **Compatibility:** additive, backward-compatible schema change (new nullable input field). Old clients keep working unchanged.
- **Reliability:** presign stays stateless and idempotent (each call creates a new key). No DB, no external call beyond the local SDK signing.
- **Maintainability:** one `MAX_SIZE_BYTES_BY_PURPOSE` map replaces `MAX_UPLOAD_SIZE_BYTES` and `MAX_CHAT_ATTACHMENT_SIZE_BYTES`.

## 3. Sequence Diagram

```mermaid
sequenceDiagram
    participant FE as Frontend (RR server action)
    participant R as StorageResolver
    participant S as StorageService
    participant S3 as S3

    FE->>R: generateUploadUrl(input{purpose,fileName,contentType,sizeBytes?})
    R->>R: GqlAuthGuard + ValidationPipe (IsInt, IsPositive)
    R->>R: MIME allow-list check (unchanged)
    alt sizeBytes present and > MAX_SIZE_BYTES_BY_PURPOSE[purpose]
        R-->>FE: 400 BadRequest {error: FILE_TOO_LARGE}
    else ok
        R->>S: buildObjectKey(prefix, fileName)
        R->>S: generateUploadUrl(key, contentType, sizeBytes?)
        S-->>R: signed PUT URL (content-length signed when sizeBytes set)
        R-->>FE: {uploadUrl, publicUrl, key}
    end
    FE->>S3: PUT body (Content-Length = sizeBytes)
    alt body length != signed length
        S3-->>FE: 403 SignatureDoesNotMatch
    else
        S3-->>FE: 200
    end
    Note over FE,S3: Attach step unchanged: verifyUploadedObject still runs on the key
```

## 4. Actions

- Update `src/storage/constants/common.ts`
  - Add `MAX_SIZE_BYTES_BY_PURPOSE: Record<UploadPurpose, number>` (`POST_IMAGE` 5 MB, `USER_AVATAR` 5 MB, `CHAT_ATTACHMENT` 25 MB).
  - Remove `MAX_UPLOAD_SIZE_BYTES` and `MAX_CHAT_ATTACHMENT_SIZE_BYTES` and the "advisory (client-enforced)" comments.
- Update `src/storage/dto/generate-upload-url.input.ts`
  - Add `sizeBytes?: number` with `@Field(() => Int, { nullable: true })`, `@IsOptional()`, `@IsInt()`, `@IsPositive()`.
- Update `src/storage/storage.service.ts`
  - `generateUploadUrl(key, contentType, sizeBytes?)`: pass `ContentLength: sizeBytes` to `PutObjectCommand` only when defined.
- Update `src/storage/storage.resolver.ts`
  - After the MIME check, if `input.sizeBytes !== undefined && input.sizeBytes !== null` and it is greater than `MAX_SIZE_BYTES_BY_PURPOSE[input.purpose]`, throw `new BadRequestException({ message: 'File exceeds the maximum allowed size of <n> bytes for <purpose>', error: 'FILE_TOO_LARGE' })`.
  - Forward `input.sizeBytes` to `StorageService.generateUploadUrl`.
- Update the three attach-time callers to read from the shared map (behaviour unchanged):
  - `src/post-images/post-images.service.ts:32` → `MAX_SIZE_BYTES_BY_PURPOSE[UploadPurpose.POST_IMAGE]`
  - `src/user-avatars/user-avatars.service.ts:26` → `MAX_SIZE_BYTES_BY_PURPOSE[UploadPurpose.USER_AVATAR]`
  - `src/chat/chat.service.ts:137` → `MAX_SIZE_BYTES_BY_PURPOSE[UploadPurpose.CHAT_ATTACHMENT]`
- Regenerate `src/database/schema.gql` by booting the app (do not hand-edit).
- In `StorageService.generateUploadUrl`, pass `signableHeaders: new Set(['content-type'])` to `getSignedUrl` so `content-type` is signed together with `content-length` (D8).
- Conditional on V9 failing (D9): in `StorageModule`, set `requestChecksumCalculation: 'WHEN_REQUIRED'` on the `S3Client`.
- Update `CLAUDE.md` (Architecture): add a short "Storage / direct uploads" note (presign flow, the size map, the `FILE_TOO_LARGE` shape). It currently has no storage section.
- Send the FE the contract notes (handoff reply): see section 8.

## 5. Best practices applied / overridden

| Rule (source) | How it shapes this design |
|---|---|
| Validate untrusted input at the transport boundary with DTOs + `ValidationPipe` (nest-best-practices, validation) | `sizeBytes` is validated in `GenerateUploadUrlInput` with class-validator, consistent with the project's DTO convention (`CLAUDE.md`). |
| Keep resolvers thin; business rules in providers (core-controllers) | The per-purpose limit lives in a constants map. The check sits next to the existing MIME check in the resolver (the house pattern for presign), and signing stays in `StorageService`. |
| Preserve the installed major (version gate) | Project is on Nest 11.1: only `BadRequestException` with an object body is used, no Nest 12 `errorCode`. |
| Stable error contracts (skill working method) | `FILE_TOO_LARGE` is carried in the exception body's `error` field, exposed under `extensions.originalError.error`. |
| Additive schema changes (`CLAUDE.md`: schema.gql is generated) | New nullable field only. `schema.gql` is regenerated, never hand-edited. |

**Overrides:** the Nest 12 guidance prefers `errorCode` for machine-readable errors. The project is on Nest 11 and has no convention yet, so a `BadRequestException` body with `error: 'FILE_TOO_LARGE'` wins (D4). An app-wide error-code convention is a separate task.

## 6. C4 diagrams

n/a: no architectural change. Same containers (FE, API, S3), no new component.

## 7. Database structure

n/a: no persistence change. No migration, no entity change.

## 8. API documentation

#### New

- GraphQL input field `GenerateUploadUrlInput.sizeBytes: Int` (nullable, optional). Must be a positive integer. When present, the returned `uploadUrl` is bound to a PUT body of exactly this many bytes.
- Error on `generateUploadUrl`: HTTP 400 `BadRequestException` whose body is `{ statusCode: 400, message: "...", error: "FILE_TOO_LARGE" }`. In the GraphQL response the FE reads `errors[0].extensions.originalError.error === 'FILE_TOO_LARGE'`.

#### Changed

- `generateUploadUrl` returns the same payload `{ uploadUrl, publicUrl, key }`. Behaviour change only when `sizeBytes` is sent: the URL is bound to that exact length.
- Invalid `sizeBytes` (`0`, negative, non-integer) is a standard validation error (400), not `FILE_TOO_LARGE`.

#### Removed

- none (internal constants `MAX_UPLOAD_SIZE_BYTES` and `MAX_CHAT_ATTACHMENT_SIZE_BYTES` are replaced, not part of the API).

**Contract notes for the FE (answers to the handoff):**

- Send `sizeBytes = file.size` and send a PUT body of exactly that length. A different length gives an S3 403 (not `FILE_TOO_LARGE`).
- The PUT must send `Content-Type` exactly equal to the `contentType` sent to presign (now enforced by the signature). A mismatch gives an S3 403.
- Limits match the FE constants: 5 MB images/avatars, 25 MB chat.
- Omitting `sizeBytes` still works for now (unbound URL). It is expected to become required later.

## 9. Verification scenarios

| # | Scenario | Steps | Expected |
|---|---|---|---|
| V1 | Happy path | `generateUploadUrl` with `sizeBytes = 2_000_000`, `POST_IMAGE`. Decode the URL. | `X-Amz-SignedHeaders` contains `content-length`. PUT of exactly that size succeeds. |
| V1b | Content-Type signed | Decode the V1 URL; then PUT with a different `Content-Type` | `X-Amz-SignedHeaders` = `content-length;content-type;host`. The mismatched PUT gets 403. |
| V2 | Size mismatch | PUT a body of a different length to the V1 URL | S3 403 `SignatureDoesNotMatch` |
| V3 | Oversize at presign | `sizeBytes = 5 * 1024 * 1024 + 1` for `USER_AVATAR`, then `25 MB + 1` for `CHAT_ATTACHMENT` | 400, `extensions.originalError.error = FILE_TOO_LARGE`, no URL returned |
| V4 | Boundary | `sizeBytes` exactly 5 MB / 25 MB | URL issued |
| V5 | Invalid size | `sizeBytes` = `0`, `-1`, `1.5` (GraphQL rejects non-int), `null` | `0` and `-1`: 400 validation error. `null`/omitted: URL issued, unbound (as today). |
| V6 | Unauthenticated | call without a bearer token | 401, as today |
| V7 | MIME check unchanged | `POST_IMAGE` with `application/pdf` + valid size | 400 unsupported content type |
| V8 | Attach-time still verifies | attach an oversize object uploaded via an unbound URL | `verifyUploadedObject` rejects, limits identical to before |
| V9 | Real bucket | Do V1 against the real/staging bucket with the real browser PUT (Content-Type header set) | 200. Confirms the checksum query params (D9) do not break the upload. |

Automated coverage: none exists for `storage/` (only `open-graph/services/social-sharing.service.spec.ts` exists in the repo). No new tests are planned unless requested (Jest unit tests for the resolver/service would be the level). Checks before done: `npm run lint`, `npm run build`, boot the app so `schema.gql` regenerates.

## 10. Impact summary

| Module | Change | Notes |
| --- | --- | --- |
| `StorageResolver` | size check + forwards `sizeBytes` | owner of the change |
| `StorageService.generateUploadUrl` | optional `sizeBytes` → signed `ContentLength` | owner of the change |
| `GenerateUploadUrlInput` | new optional field | contract change, FE adopts |
| `storage/constants/common.ts` | new `MAX_SIZE_BYTES_BY_PURPOSE`; two old constants removed | single source of truth |
| `PostImagesService`, `UserAvatarsService`, `ChatService` | read limits from the new map; behaviour unchanged | only touched, regression-prone (no tests) |
| `StorageModule` (S3 client) | conditional: `requestChecksumCalculation: 'WHEN_REQUIRED'` | only if V9 fails (D9) |
| `src/database/schema.gql` | regenerated | do not hand-edit |
| `CLAUDE.md` | new storage section | docs |
| Database | none | no migration |
| FE (`react_pdp_project`) | sends `sizeBytes`, reads `FILE_TOO_LARGE`, PUT `Content-Type` must equal presigned value | handoff reply |

## 11. Decision log

| # | Decision | Options | Decided by |
|---|---|---|---|
| D1 | Task name `direct-upload-gaps` | `upload-size-bound`, `presign-size-limit` | User |
| D2 | `sizeBytes` is optional now, required in a follow-up | optional / required / optional→required | User (accepted recommendation) |
| D3 | Reject over-limit at presign with 400, and bind the URL | reject+bind / bind only | User (accepted recommendation) |
| D4 | Error code via `BadRequestException({ message, error: 'FILE_TOO_LARGE' })` | that / `GraphQLError` extensions / shared filter | User (accepted recommendation) |
| D5 | Bound via signed `Content-Length` on the PUT | signed Content-Length / presigned POST content-length-range | User (accepted recommendation) |
| D6 | Single `MAX_SIZE_BYTES_BY_PURPOSE` map | one map / keep two constants + lookup | User (accepted recommendation) |
| D8 | Sign `content-type` in the presigned URL now | leave as is / sign now | User |
| D9 | Checksum params: verify on staging (V9), apply `WHEN_REQUIRED` only if uploads fail | verify then fix / set now / out of scope | User (accepted recommendation) |
| D7 | Keep `verifyUploadedObject` as defense in depth; orphan cleanup out of scope; no new tests unless asked | n/a | Assumed in the design, confirm in review |

## 12. Open

none. D8 raises the FE contract: the PUT `Content-Type` must match the presigned value exactly (see section 8).
