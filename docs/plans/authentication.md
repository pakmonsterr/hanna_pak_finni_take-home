# Authentication

_Last updated: 2026-12-13_

**Status: deferred (D-034), brainstorming only.** The first version ships without sign-in so the base functionality comes first. Auth is the next thing I'd build with more time. This file records my current leaning on each big decision, plus the ones still open. None of it is final or logged in `decisions.md`.

## Why it matters

- Patient data is sensitive. In a real deployment, only authorized providers should be able to see or change it.
- Without auth, anyone with the URL can call the API. The data is fictional, and per-IP rate limiting limits abuse, but that's not access control.
- Auth would let the history record *who* made each change, completing the audit trail (D-011, D-051).

## Summary of my leanings

| # | Decision | Leaning |
|---|---|---|
| 1 | Identity provider | Google Cloud Identity Platform, after first confirming it's HIPAA-compliant |
| 2 | Sign-in method | Enterprise SSO |
| 3 | Multi-factor authentication | Required for everyone |
| 4 | Who gets an account | SSO provisioning |
| 5 | Authorization | Every signed-in user can do everything |
| 6 | Tenancy | Single practice |
| 7 | Sessions | **Open question** |
| 8 | Auditing | Record who changed what |
| 9 | Protecting the API | **Open question** |
| 10 | Demo access for interviewers | **Open question** |
| 11 | Testing | Auth emulator in API tests, failure-case tests and a signed-in end-to-end test |

## How it would work, given those leanings

- Providers sign in through their clinic's identity system (SAML or OIDC), brokered by Identity Platform. MFA is enforced at sign-in.
- The frontend sends the user's ID token with every API call (`Authorization: Bearer <token>`). Whether to use bearer tokens or session cookies is still open (decision 7).
- Express middleware verifies the token with the Firebase Admin SDK, returns `401` if it's missing or invalid, and puts the user on the request.
- The whole app sits behind a sign-in screen.
- Data Connect stays reachable only through the API (the admin SDK), so every read and write passes the same check.
- Each history entry records the user who made the change.

## The decisions

### 1. Identity provider

**Leaning: Google Cloud Identity Platform.** Before committing to it, I'd need to investigate whether it's HIPAA-compliant: check Google's list of products covered by its HIPAA Business Associate Agreement and what configuration that coverage requires.

Options considered:
- **Firebase Auth:** already in the stack, free at this scale, with an emulator. Its BAA coverage would need checking too.
- **Identity Platform:** the paid upgrade of Firebase Auth. It uses the same SDK, and adds enterprise SSO (SAML and OIDC), multi-tenancy, blocking functions and an SLA.
- **A dedicated auth vendor** (Auth0, Okta, WorkOS, Clerk): stronger enterprise features, but another vendor, another bill and another BAA.

### 2. Sign-in method

**Leaning: enterprise SSO.** Providers sign in with their clinic's existing identity system, such as Okta or Microsoft Entra, through SAML or OIDC. Identity Platform supports this.

Options considered: email and password, Google sign-in, enterprise SSO, passwordless email links.

### 3. Multi-factor authentication

**Leaning: required for everyone.**

Open detail: with SSO, the clinic's identity system normally handles MFA. I'd still need to decide whether Fakey trusts the clinic's MFA, and checks for it in the sign-in response, or adds its own second factor on top.

Options considered: required for everyone, admins only, left to SSO, optional.

### 4. Who gets an account

**Leaning: SSO provisioning.** An account is created the first time someone signs in through their clinic's SSO.

Follow-ups this raises:
- Which identity system (which clinic's directory) is trusted.
- How quickly access ends when the clinic removes someone. Revocation ties into decision 7.

Options considered: invite only, domain allowlist, SSO provisioning, open sign-up.

### 5. Authorization: what each user can do

**Leaning: every signed-in user can do everything.** This matches the existing assumption that all providers see all patients. There are no roles or per-patient restrictions.

Options considered:
- Everyone can do everything.
- Roles, such as admin, provider and front desk.
- Care-team access, where providers see only their assigned patients.
- Roles plus care teams.

### 6. One practice or many

**Leaning: single practice**, matching the existing assumption. There's one shared patient list.

Options considered: single practice, multi-tenant now, single now with a practice ID column added early.

### 7. Sessions: open question

To decide:
- **Bearer ID tokens:** the Firebase default. Tokens last an hour and refresh automatically, there's no CSRF risk, and the API stays stateless. A token stolen through an XSS bug works until it expires.
- **HttpOnly session cookies:** JavaScript can't read them, so XSS can't steal them, but the app then needs CSRF protection.
- **Idle timeout:** clinic computers are often shared, so should the app sign out after inactivity, and after how long?
- **Revocation checks:** check on every request whether a token was revoked, so a disabled user is locked out at once instead of within the hour.

### 8. Auditing

**Leaning: record who changed what.** Each `PatientStatusHistory` and `PatientFieldChange` row gets a `changedBy` (the user's ID plus a display name or email), shown in the drawer's history. This needs a schema change. Existing rows would show "unknown".

Not chosen for now:
- **A log of who viewed which patient.** HIPAA expects access logging, so this would come up with real data.
- **A sign-in event log.** The identity provider usually keeps one anyway.

### 9. Protecting the API: open question

To decide:
- **Per-user rate limits**, instead of only per IP.
- **Firebase App Check**, to prove requests come from the real web app.
- **Separate `401` and `403` responses**, never revealing whether a patient exists to someone who can't see it.

### 10. Demo access for interviewers: open question

With SSO sign-in, interviewers would need a way in. To decide:
- A demo account in a test identity provider, with credentials shared privately and never committed to the public repo.
- A read-only demo role.
- Keeping the demo site public, with auth turned on by a flag for real deployments.

### 11. Testing

**Leaning: all three of these.**
- **The Auth emulator in the API tests,** so tests can create users and tokens without touching production.
- **Failure-case tests:** no token, an expired or forged token, and a disabled user are all rejected.
- **A signed-in end-to-end test:** the Playwright test signs in with a test user before the existing happy path.
