# ASH STORE Security Specification

## 1. Data Invariants
1. **Unique Slug & ID Integrity**: Every `/apps/{appId}` document uses its URL-safe slug (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) as both `doc.id`, `appId`, and `slug`. Duplicate slugs are impossible.
2. **Draft Isolation**: Unauthenticated visitors can only `get` or `list` `/apps/{appId}` documents where `publicationStatus == 'published'`. Drafts and archived listings are strictly readable only by verified admins.
3. **Strict Public Download Increment**: Unauthenticated visitors can update ONLY `downloadCount` on a `published` app, and only by `+1` (`incoming().downloadCount == existing().downloadCount + 1`). All other fields remain immutable to non-admins.
4. **PII Isolation**: `/contactMessages/{messageId}` permits validated `create` from visitors (with initial `status == 'unread'`) and restricts all `get`, `list`, `update`, `delete` operations exclusively to verified admins.
5. **Verified Admin Authentication**: Admin privileges require `request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped owner email (`sohebkhatik29@gmail.com`) or an explicit `/admins/{uid}` document.
6. **Temporal & Ownership Immutability**: `createdAt` and `updatedAt` must match `request.time` on create; `createdAt`, `createdBy`, `appId`, and `slug` are immutable on update.
7. **Volumetric & URL Safety**: All string fields have strict `minLength`/`maxLength` bounds; arrays (`screenshotUrls`) are bounded to `<= 8` items; URLs must begin with `https://`, `http://`, or `/uploads/` or `/src/assets/` (never `javascript:` or `data:`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: User with `email: "sohebkhatik29@gmail.com"` and `email_verified: false` attempts to create `/apps/evil-app` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on App Create**: Admin sends `isSuperVerified: true` alongside valid fields -> `PERMISSION_DENIED` (`hasOnly` blocks unknown fields).
3. **Draft Leakage via Blanket List**: Unauthenticated client executes `getDocs(collection(db, 'apps'))` without `where('publicationStatus', '==', 'published')` -> `PERMISSION_DENIED`.
4. **Download Counter Inflation**: Unauthenticated user updates `downloadCount` from `10` to `999999` -> `PERMISSION_DENIED`.
5. **Download Counter Tampering with Title**: Unauthenticated user updates `downloadCount: 11` AND `name: "Hacked"` -> `PERMISSION_DENIED`.
6. **Unbounded Screenshot Array**: Admin submits `screenshotUrls` with 25 items -> `PERMISSION_DENIED`.
7. **XSS URI Injection**: Admin submits `downloadUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Client attempts `setDoc(doc(db, 'apps', 'invalid/../slug!'), ...)` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Admin submits `createdAt: Timestamp.fromMillis(0)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
10. **Contact PII Scraping**: Non-admin signed-in user tries `getDocs(collection(db, 'contactMessages'))` -> `PERMISSION_DENIED`.
11. **Contact Status Tampering on Create**: Visitor creates a contact message with `status: 'resolved'` -> `PERMISSION_DENIED`.
12. **Self-Privilege Escalation**: Non-admin user attempts `setDoc(doc(db, 'admins', request.auth.uid), { role: 'admin', ... })` -> `PERMISSION_DENIED`.
