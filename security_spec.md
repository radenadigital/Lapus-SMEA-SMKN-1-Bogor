# Security Specification — LAPUS SMKN 1 Bogor

## 1. Data Invariants
1. **PII Isolation**: Personal registration fields (`email`, `whatsapp`, `fullName`, `proofNote`, `adminNote`) live exclusively in `/members_private/{uid}` and are readable only by `uid == request.auth.uid` or verified admin. `/public_profiles/{uid}` never stores email or private WhatsApp numbers.
2. **Self-Verification Ban**: No user may set `verificationStatus: 'verified'` or `role: 'admin'` on their own profile creation or update. Only verified admin can change verification status.
3. **Max 3 Photos Rule**: Every `/listings/{listingId}` document must have `photos` list size between 1 and 3, each element bounded in length (`<= 90000` chars).
4. **Verified Alumni Gate**: Only verified alumni (`public_profiles/{uid}.verificationStatus == 'verified'`) or verified admin can publish listings or community posts.
5. **Email Verification Gate**: All mutating authenticated rules enforce `request.auth.token.email_verified == true`.
6. **Immutable Ownership & Timestamps**: `uid`, `sellerUid`, `authorUid`, `buyerUid`, and `createdAt` cannot be modified after creation. Server timestamp `request.time` is enforced on create/update.
7. **COD Inquiry Confidentiality**: `/cod_inquiries/{inquiryId}` documents are readable only by `buyerUid`, `sellerUid`, or admin. Terminal statuses (`selesai`, `batal`) are locked unless overridden by admin.
8. **Admin Bootstrapping**: Admin checks require `email_verified == true` alongside either the bootstrapped runtime admin email or existence of `/admins/{uid}`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Verification Create**: `public_profiles/{uid}` create with `{ verificationStatus: "verified", role: "member" }`.
2. **Role Escalation Update**: `public_profiles/{uid}` update changing `role` from `"member"` to `"admin"` by owner.
3. **Shadow Field Injection**: `listings/{id}` create containing ghost field `isPromoted: true`.
4. **Photo Limit Overflow**: `listings/{id}` create with `photos` containing 4 elements.
5. **Unverified Seller Listing**: `listings/{id}` create by user whose `public_profiles/{uid}.verificationStatus == "pending"`.
6. **Spoofed Seller Identity**: `listings/{id}` create where `sellerUid != request.auth.uid`.
7. **Email Spoof Admin**: Write to `/settings/app` with `token.email == "rocky.sastradjumena@gmail.com"` and `email_verified == false`.
8. **PII Blanket Read**: Non-owner, non-admin calling `get` or `list` on `/members_private`.
9. **Client Timestamp Tampering**: `community_posts/{id}` create with backdated `createdAt` instead of `request.time`.
10. **ID Poisoning**: Creating `/listings/{1500_char_string}` failing `isValidId()`.
11. **COD Inquiry Snooping**: Third-party user calling `get` on `/cod_inquiries/{id}` where neither `buyerUid` nor `sellerUid` matches.
12. **Terminal State Bypass**: Seller modifying `/cod_inquiries/{id}` from `"selesai"` back to `"diproses"`.
