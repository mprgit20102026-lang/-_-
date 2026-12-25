# Security Specification — فاتورتك بإيدك (FATOORTAK BI EIDAK)

## 1. Core Data Invariants
1. **Strict Tenant Isolation**: Every record inside `/companies/{companyId}` and its subcollections belongs to a single verified `ownerUid` matching `request.auth.uid` with `request.auth.token.email_verified == true`.
2. **PII Isolation**: `/users/{userId}` and `/companies/{companyId}/contacts/{contactId}` contain email/phone/address/taxId and are readable ONLY by the owner. No blanket `isSignedIn()` reads anywhere.
3. **Immutable Accounting Ledger**: Posted `/journalEntries/{entryId}` cannot be deleted or have their lines/amounts modified. Only marking `status: 'reversed'` + `reversedByEntryId` is permitted alongside a reversal entry.
4. **Balanced Double-Entry**: `totalDebit == totalCredit && totalDebit > 0 && lines.size() >= 2 && lines.size() <= 50`.
5. **Idempotency Locks**: `/idempotency/{key}` is strictly create-only (no update, no delete) to prevent duplicate posting on retry or double-click.
6. **Temporal & Key Integrity**: `createdAt == request.time` on create, `updatedAt == request.time` on update, `ownerUid` and `companyId` are immutable on update, strict `hasOnly()` allowlists prevent shadow fields.

## 2. Dirty Dozen Attack Payloads (All MUST Return PERMISSION_DENIED)
1. **Cross-tenant read**: User B attempts `get /companies/{companyA}/documents/doc1`.
2. **Shadow field injection**: Create `/companies/{id}` with extra field `isAdmin: true`.
3. **Unverified email write**: User with `email_verified: false` creates `/users/{uid}`.
4. **ID poisoning**: Create document with 300-char ID or invalid characters (`foo$bar`).
5. **Owner spoofing**: Create `/companies/{id}/contacts/c1` with `ownerUid: "victim"`.
6. **Unbalanced journal entry**: Create `/journalEntries/j1` with `totalDebit: 100, totalCredit: 90`.
7. **Journal deletion**: Owner attempts `delete /companies/{id}/journalEntries/j1`.
8. **Mutating reversed entry**: Owner tries to change `lines` or `totalDebit` of a posted journal entry.
9. **Client timestamp forgery**: Create `/contacts/c1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Oversized lines array**: Create `/documents/d1` with 100 line items (exceeds cap of 50).
11. **Duplicate idempotency overwrite**: Update or delete an existing `/idempotency/{key}` lock.
12. **Blanket list query**: User B runs `list /companies/{companyA}/journalEntries` without matching `ownerUid`.
