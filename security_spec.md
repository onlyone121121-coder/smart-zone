# Firestore Security Specification — Smart Zone Reminders

## 1. Data Model & Relationship Mapping
- **Collection:** `/reminders/{reminderId}`
- **Master Source of Truth:** Each reminder document is strictly private and owned by `resource.data.ownerId` (Firebase Auth UID). There are no shared projects, public lists, or admin roles required for personal reminders.
- **No PII stored:** Only task title, optional note, timestamps, repeat mode, status, snooze counter, and boolean audio flags are stored. User emails and display names are never persisted to Firestore.

## 2. Data Invariants
1. **Default Deny:** Every path not explicitly matched is denied for all reads and writes.
2. **Authentication & Verification:** All reads require `request.auth != null`. All writes (`create`, `update`, `delete`) require `request.auth != null && request.auth.token.email_verified == true`.
3. **Path ID Hardening:** Single-document operations (`get`, `create`, `update`, `delete`) enforce `reminderId` matching `^[a-zA-Z0-9_\-]+$` with length `1..128`.
4. **Identity Integrity:** On `create`, `incoming().ownerId == request.auth.uid`. On `update`, `ownerId` is immutable (`incoming().ownerId == existing().ownerId == request.auth.uid`).
5. **Exact Schema (No Shadow Fields):** `incoming().keys()` must have all and only the 12 explicit keys defined in `firebase-blueprint.json`: `ownerId`, `title`, `note`, `dueAtMs`, `repeat`, `status`, `snoozeCount`, `soundEnabled`, `voiceEnabled`, `completedAtMs`, `createdAt`, `updatedAt`.
6. **Boundary Limits:**
   - `title`: string, `1 <= size <= 140`
   - `note`: string, `0 <= size <= 300`
   - `dueAtMs`: int, `1577836800000 <= val <= 4102444800000` (2020–2100)
   - `repeat`: `'none' | 'daily' | 'weekly'`
   - `status`: `'pending' | 'snoozed' | 'done'`
   - `snoozeCount`: int, `0 <= val <= 50`
   - `completedAtMs`: int, `0` when active, `>= 1577836800000 && <= 4102444800000` when `status == 'done'`
7. **Temporal Integrity:** `createdAt == request.time` and `updatedAt == request.time` on `create`. On `update`, `createdAt == existing().createdAt` (immutable) and `updatedAt == request.time`.
8. **Action-Based Updates & Terminal State Locking:** Once `existing().status == 'done'`, NO further updates are allowed (only `delete`). Active reminders may only transition via three allowlisted actions:
   - `edit`: `['title', 'note', 'dueAtMs', 'repeat', 'soundEnabled', 'voiceEnabled', 'updatedAt']` (subset)
   - `snooze`: `['dueAtMs', 'status', 'snoozeCount', 'updatedAt']` (`status == 'snoozed'`, `snoozeCount == existing().snoozeCount + 1`)
   - `complete`: `['status', 'completedAtMs', 'updatedAt']` (`status == 'done'`, `completedAtMs >= 1577836800000`)
9. **Secure List Queries:** `allow list` strictly requires `isSignedIn() && resource.data.ownerId == request.auth.uid` (no blanket reads, no client delegation).

## 3. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/create:** `auth = null`, `get /reminders/rem-1` or `create /reminders/rem-1`.
2. **Unverified email write:** `auth = { uid: 'u1', token: { email_verified: false } }`, `create` valid reminder.
3. **Identity spoofing on create:** `auth.uid = 'u1'`, `ownerId = 'u2'`.
4. **Shadow/ghost field on create:** valid reminder + `isAdmin: true`.
5. **Owner reassignment on update:** `auth.uid = 'u1'`, update `ownerId` from `'u1'` to `'u2'`.
6. **Cross-user read/list:** `auth.uid = 'u2'`, `get /reminders/rem-1` (owned by `'u1'`) or unfiltered `list /reminders`.
7. **Oversized title (DoW):** `title = 'a'.repeat(500)`.
8. **Poisoned document ID:** `create /reminders/rem..bad$id` or 200-char ID.
9. **Fake client timestamp on create:** `createdAt = new Date('2020-01-01')` instead of `request.time`.
10. **Immutable `createdAt` tampering on update:** update `createdAt` to `request.time` on an existing doc.
11. **Terminal state resurrection:** update a `status: 'done'` reminder back to `status: 'pending'`.
12. **Snooze counter skipping / invalid value poisoning:** update `snoozeCount` from `0` to `10`, or set `title: true` (boolean), or modify `title` + `status` in the same action.
