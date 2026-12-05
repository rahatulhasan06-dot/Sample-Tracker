# Security Specification — Atelier Track Firestore Rules

## 1. Data Invariants
1. Every document under `/workspaces/{workspaceId}/samples/{sampleId}` and `/workspaces/{workspaceId}/activity/{activityId}` belongs to an existing parent `/workspaces/{workspaceId}` and is accessible ONLY to verified authenticated users whose UID exists in `/workspaces/{workspaceId}/members/{uid}`.
2. Users cannot self-assign `role: "admin"` when joining a workspace; member enrollment only permits `role == "member"` unless the caller is a verified admin.
3. Immutable fields (`id`, `workspaceId`, `createdAt`, `createdByUid`, `createdByName`) cannot be altered after creation.
4. All server timestamps (`createdAt` on create, `updatedAt` on create/update) must equal `request.time`.
5. Every string field is bounded with explicit `.size()` checks matching `firebase-blueprint.json`, and all document IDs satisfy `^[a-zA-Z0-9_\-]+$`.
6. Shadow fields (keys outside the schema allowlist) are rejected on create and update via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read** on `/workspaces/dekko-sampling-team/samples/sample-1` -> DENIED.
2. **Unverified email write** (`email_verified: false`) attempting to create a sample -> DENIED.
3. **Non-member list query** on `/workspaces/dekko-sampling-team/samples` -> DENIED by Master Gate `isWorkspaceMember(workspaceId)`.
4. **Privilege escalation on join**: Creating `/workspaces/dekko-sampling-team/members/{uid}` with `role: "admin"` -> DENIED.
5. **Identity spoofing on member creation**: Creating `/workspaces/dekko-sampling-team/members/otherUid` while authenticated as `myUid` -> DENIED.
6. **Shadow field injection**: Creating a `SampleItem` with extra key `isApprovedByAdmin: true` -> DENIED by `keys().hasOnly(...)`.
7. **Author UID spoofing**: Creating a `SampleItem` with `createdByUid: "someone-else"` -> DENIED.
8. **Immutable field mutation**: Updating `createdAt` or `createdByUid` on an existing `SampleItem` -> DENIED by `affectedKeys().hasOnly(...)` and immutability check.
9. **Client timestamp forgery**: Creating or updating a `SampleItem` with a client-forged `updatedAt` != `request.time` -> DENIED.
10. **Invalid brand/category combination**: Creating a `SampleItem` with `brand: "orbico"` and `category: "gll_lf_ms"` -> DENIED by domain enum validation.
11. **Resource poisoning / 1MB string**: Updating `remarks` or `pc9` with oversized strings exceeding schema `maxLength` -> DENIED.
12. **Activity log tampering**: Attempting to `update` or `delete` an immutable `/workspaces/{workspaceId}/activity/{activityId}` entry -> DENIED.
