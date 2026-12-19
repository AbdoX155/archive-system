# Security Specification — Itqan Service Booking & Inquiry Portal

## 1. Data Invariants
1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` rejects all reads and writes.
2. **Verified Identity**: All writes and all private reads require an authenticated user with `request.auth.token.email_verified == true`.
3. **PII Isolation**: `users/{userId}` and `requests/{requestId}` (containing phone, email, address) are readable only by the owning user (`uid == customerId`) or a verified administrator.
4. **No Self-Escalation**: Users can only write `role: "customer"` in their own `/users/{userId}` document. Only existing administrators can create/update/delete `/admins/{adminId}` or manage `/services/{serviceId}`.
5. **Initial Request State**: A customer-created request must start with `status: "pending"`, `adminReply: ""`, `assignedTechnician: ""`, `repliedBy: ""`, and `customerId == request.auth.uid`.
6. **Immutable Ownership & Timestamps**: `customerId`, `trackingCode`, `requestType`, `customerEmail`, and `createdAt` can never change after creation. Every `createdAt` and `updatedAt` must equal `request.time`.
7. **Terminal State Locking**: Once a request is `completed` or `cancelled`, customers cannot mutate it further. Only administrators retain an override to correct status or notes.
8. **Master Gate for Messages**: Access to `/requests/{requestId}/messages/{messageId}` verifies the parent request exists and checks parent `customerId` against `request.auth.uid` (or `isAdmin()`). `senderRole: "admin"` is restricted strictly to `isAdmin()`.
9. **Path ID Hardening**: All single-document operations validate document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
10. **Strict Key Allowlists**: Every `create` verifies `hasAll` and `hasOnly`. Every `update` action branch verifies `affectedKeys().hasOnly(...)` after running `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Actor | Malicious Payload / Operation | Expected Result |
|---|---|---|---|---|---|
| 1 | Self-Role Escalation | `/users/u1` | `u1` (customer) | `{ uid: "u1", role: "admin", ... }` | `PERMISSION_DENIED` |
| 2 | Shadow Ghost Field | `/requests/req_1` | `u1` (customer) | Valid request + `{ isVerified: true }` | `PERMISSION_DENIED` |
| 3 | Identity Spoofing | `/requests/req_1` | `u1` (customer) | `{ customerId: "u2", ... }` | `PERMISSION_DENIED` |
| 4 | Unverified Admin Email Spoof | `/requests/req_1` | `email: "am6402553@gmail.com"`, `email_verified: false` | `get` or `list` | `PERMISSION_DENIED` |
| 5 | PII Cross-User Read | `/requests/req_of_u2` | `u1` (customer) | `get` | `PERMISSION_DENIED` |
| 6 | Blanket List Scrape | `/requests` | `u1` (customer) | `list` without `customerId == "u1"` | `PERMISSION_DENIED` |
| 7 | Forged Admin Reply on Create | `/requests/req_1` | `u1` (customer) | `{ status: "confirmed", adminReply: "Free service", ... }` | `PERMISSION_DENIED` |
| 8 | Client-Forged Timestamp | `/requests/req_1` | `u1` (customer) | `{ createdAt: "2020-01-01T00:00:00Z", ... }` | `PERMISSION_DENIED` |
| 9 | Reopening Terminal Request | `/requests/req_done` (`completed`) | `u1` (owner) | `update { status: "pending", updatedAt: serverTimestamp() }` | `PERMISSION_DENIED` |
| 10 | Value Poisoning (Oversized String) | `/requests/req_1` | `u1` (owner) | `update { notes: "x".repeat(1500), updatedAt: serverTimestamp() }` | `PERMISSION_DENIED` |
| 11 | Orphan / Role-Spoofed Message | `/requests/req_1/messages/m1` | `u1` (owner) | `{ senderId: "u1", senderRole: "admin", body: "Approved", ... }` | `PERMISSION_DENIED` |
| 12 | Document ID Poisoning | `/requests/bad id with spaces!` | `u1` (customer) | `create` with invalid ID characters | `PERMISSION_DENIED` |
