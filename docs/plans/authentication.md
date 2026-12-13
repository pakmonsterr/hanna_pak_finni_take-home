# Authentication

_Last updated: 2026-12-13_

**Status: deferred (D-034), brainstorming only.** The first version ships without sign-in so the base functionality comes first. Auth is the next thing I'd build with more time. This file lists the big decisions it would need and the options for each. Nothing here is decided yet.

## Why it matters

- Patient data is sensitive. In a real deployment, only authorized providers should be able to see or change it.
- Without auth, anyone with the URL can call the API. The data is fictional, and per-IP rate limiting limits abuse, but that's not access control.
- Auth would let the history record *who* made each change, completing the audit trail (D-011, D-051).

## Likely approach (not yet decided)

- **Firebase Auth** (or Identity Platform, see below) handles sign-in in the frontend.
- The frontend sends the user's ID token with every API call (`Authorization: Bearer <token>`).
- Express middleware verifies the token with the Firebase Admin SDK, returns `401` if it's missing or invalid, and puts the user on the request.
- The whole app sits behind a sign-in screen.
- Data Connect stays reachable only through the API (the admin SDK), so every read and write passes the same auth check.

## Big decisions

### 1. Identity provider

Which service owns user accounts and sign-in?

- **Firebase Auth:** already in the stack, free at this scale, with an emulator for local tests. Before using it with real patient data, check Google's list of products covered by its HIPAA BAA. The upgrade to Identity Platform may be needed for coverage.
- **Google Cloud Identity Platform:** the paid upgrade of Firebase Auth. It uses the same SDK, and adds enterprise SSO (SAML and OIDC), multi-tenancy, blocking functions and an SLA.
- **A dedicated auth vendor** (Auth0, Okta, WorkOS, Clerk): stronger enterprise features and admin tools, but another vendor, another bill and another BAA.
- **Build it myself:** not a serious option. Password storage, resets and MFA are easy to get wrong.

### 2. Sign-in method

- **Email and password:** accounts are created by an admin. It's simple, and a demo login can be given to interviewers.
- **Google sign-in:** one click, but it needs a rule for which Google accounts are allowed (for example, one email domain).
- **Enterprise SSO (SAML or OIDC):** providers sign in with their clinic's existing identity system, such as Okta or Microsoft Entra. This is what larger practices expect, and it needs Identity Platform or a vendor.
- **Passwordless email links:** no passwords to manage, but each sign-in depends on email delivery.

### 3. Multi-factor authentication

- **Required for everyone:** the norm for systems holding health data, at the cost of more friction at sign-in.
- **Optional, or required only for admins.**
- **Left to SSO:** if providers sign in through their clinic's identity system, that system enforces MFA.

### 4. Who gets an account

- **Invite only:** an admin creates or invites each provider. Realistic for a clinic.
- **Open sign-up:** easiest for interviewers, but then anyone can see the data.
- **Domain allowlist:** anyone with an email at the practice's domain can sign in.
- **SSO provisioning:** accounts are created on first SSO sign-in, and removed when the clinic's identity system removes the person.
- **Offboarding:** however accounts are created, there needs to be a way to disable one immediately and end its active sessions when someone leaves.

### 5. Authorization: what each user can do

Signing in proves *who* someone is. This decides *what* they can do.

- **Every signed-in user can do everything.** This matches the current assumption that all providers see all patients.
- **Roles:** for example, admin (manages users), provider (full patient access) and front desk (adds patients, edits contact details, read-only otherwise). Roles live in custom claims on the token and are checked in API middleware.
- **Care-team access:** providers see only patients assigned to them. That's much more complex: every query is filtered, and you need rules for assignment, handoffs and emergency "break-glass" access.
- **Delete rights:** should deleting a patient need a higher role than editing one?

### 6. One practice or many

- **Single practice:** the current assumption. One shared patient list.
- **Multiple practices (multi-tenant):** each patient row gets a practice ID, every query filters by the signed-in user's practice, and a user's practice comes from their token. This changes the data model, the dedupe key (duplicates are only duplicates within one practice) and the indexes. It's much cheaper to decide before real data exists than after.

### 7. Sessions

- **Bearer ID tokens:** the Firebase default. Tokens last an hour and refresh automatically, there's no CSRF risk, and the API stays stateless. A token stolen through an XSS bug works until it expires.
- **HttpOnly session cookies:** JavaScript can't read them, so XSS can't steal them, but the app then needs CSRF protection. Lifetime can be set from minutes to days.
- **Idle timeout:** clinic computers are often shared. Should the app sign out after a period of inactivity, and how long?
- **Revocation:** should the API check on every request whether a token was revoked, which costs an extra lookup, so a disabled user is locked out at once instead of within the hour?

### 8. Auditing

- **Who changed what:** add a `changedBy` (user ID plus a display name or email) to each `PatientStatusHistory` and `PatientFieldChange` row, and show it in the drawer's history. This needs a schema change. Existing rows would show "unknown".
- **Who viewed what:** HIPAA expects a log of who *accessed* patient records, not only who changed them. That means a separate, append-only access log: which user opened which patient, and when.
- **Sign-in events:** successes, failures and lockouts. The identity provider usually logs these already.

### 9. Protecting the API itself

- **Rate limits per user** instead of only per IP, once requests carry an identity.
- **Firebase App Check:** proves requests come from the real web app, which adds protection against scripted abuse. It doesn't replace auth.
- **Error responses:** keep `401` (not signed in) and `403` (signed in but not allowed) distinct, and never reveal whether a patient exists to someone who can't see it.

### 10. Demo access for interviewers

- **A shared demo account** whose credentials are given privately, never committed to the public repo.
- **A read-only demo role**, so the shared demo account can't change or delete data.
- **A data reset**, such as a scheduled reseed, so demo edits don't pile up.
- **Keep a public mode:** leave the site open and add auth only behind a flag. That's simpler, but weaker as a demonstration.

### 11. Testing

- Run the Auth emulator alongside the Data Connect emulator, so API tests can create users and tokens without touching production.
- Test cases: no token, an expired or forged token, a disabled user, and each role's allowed and forbidden actions.
- The Playwright test signs in with a test user before the existing happy path.
