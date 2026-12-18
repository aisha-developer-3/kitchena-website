# Kitchena Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Scoped PII**: Customer profiles (`/users/{userId}`), carts (`/carts/{userId}`), wishlists (`/wishlists/{userId}`), and orders (`/orders/{orderId}`) contain PII or personal commerce state and are readable only by `request.auth.uid == userId` (or `resource.data.userId == request.auth.uid`) or a verified admin.
2. **Admin Privilege Boundary**: Admin status is determined exclusively via `exists(/databases/$(database)/documents/adminUsers/$(request.auth.uid))` or the verified bootstrapped admin email (`ibrahimmalik20060@gmail.com` with `request.auth.token.email_verified == true`). Customers cannot set `role`, `isAdmin`, or write to `/adminUsers`.
3. **Catalog & Editorial Integrity**: Only verified admins may create, update, or delete `/products`, `/categories`, `/articles`, `/recipes`, `/siteSettings`, `/coupons`, and `/activityLogs`.
4. **Order Integrity**: Orders must be created with `userId == request.auth.uid`, initial `status == 'pending'`, non-empty bounded `items` (`<= 50`), non-negative totals, and `createdAt == request.time`. Customers cannot elevate order status to `confirmed`/`shipped`/`delivered`—only admins may transition order status.
5. **Review Moderation**: Verified signed-in users may create reviews with `userId == request.auth.uid` and `status == 'pending'` (or `rating` 1..5). Only admins may approve/reject reviews.
6. **Coupon Enumeration Guard**: Coupons allow single-document `get` by exact code to apply at checkout, while `list`, `create`, `update`, and `delete` are strictly admin-only.
7. **Temporal & ID Hardening**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), all strings enforce `.size()` upper bounds, and all `createdAt`/`updatedAt` timestamps require `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Promotion**: Customer writes `{ uid: auth.uid, email: "attacker@x.com", role: "super_admin" }` to `/adminUsers/{auth.uid}` -> **REJECTED** (`isAdmin()` false).
2. **Shadow Field Injection on User Profile**: Customer adds `{ isAdmin: true, status: "active" }` when updating `/users/{auth.uid}` -> **REJECTED** (`hasOnly` & `affectedKeys` block shadow keys and `status` escalation).
3. **Cross-User PII Read**: Signed-in User A calls `get(/users/userB)` or `list(/users)` -> **REJECTED** (`isOwner(userId)` / `isAdmin()` enforced).
4. **Order Status Spoofing on Create**: Customer submits new order with `status: "delivered"` and `total: 0` -> **REJECTED** (`status == 'pending'` required on create).
5. **Order Forgery for Another User**: Customer submits order with `userId: "victimUid"` -> **REJECTED** (`incoming().userId == request.auth.uid`).
6. **Unverified Email Admin Spoof**: Token claims `email: "ibrahimmalik20060@gmail.com"` with `email_verified: false` -> **REJECTED** (`email_verified == true` mandatory).
7. **ID Poisoning**: Write to `/products/..%2F..%2FadminUsers` or 300-char ID -> **REJECTED** (`isValidId()` regex & length guard).
8. **1MB String Exhaustion (Denial of Wallet)**: Write product or review with 50,000-character string -> **REJECTED** (`.size()` max bounds enforced on every string).
9. **Coupon List Scraping**: Anonymous or signed-in customer runs `list(/coupons)` -> **REJECTED** (`allow list: if isAdmin()`).
10. **Review Auto-Approval**: Customer creates review with `status: "approved"` -> **REJECTED** (`status == 'pending'` enforced on create).
11. **Order Backdating**: Customer creates order with client-forged `createdAt` timestamp in the past -> **REJECTED** (`createdAt == request.time`).
12. **Terminal Order Mutation**: Non-admin attempts to update an order after placement -> **REJECTED** (`allow update: if isAdmin()`).
