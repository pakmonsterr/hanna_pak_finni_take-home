# Authentication

_Last updated: 2026-12-13_

**Status: deferred (D-034).** The first version ships without sign-in so the base functionality comes first. Auth is the next thing I'd build with more time, and I'll build it here if time allows after the base app is done.

## Why it matters

- Patient data is sensitive. In a real deployment, only authorized providers should be able to see or change it.
- Without auth, anyone with the URL can call the API. The data is fictional, and per-IP rate limiting limits abuse, but that's not access control.
- Auth would let status history record *who* made each change, completing the audit trail (D-011).

## Likely approach (not yet decided)

- **Firebase Auth** handles sign-in in the frontend.
- The frontend sends the user's Firebase ID token with every API call (`Authorization: Bearer <token>`).
- Express middleware verifies the token with the Firebase Admin SDK and returns `401` if it's missing or invalid.
- The whole app sits behind a sign-in screen.

## Open questions

### Sign-in method

- **Email/password:** accounts created in the Firebase console. A demo login can be given to interviewers. Simple and self-contained.
- **Google sign-in:** one click with a Google account, but requires deciding which Google accounts are allowed.
- **Both:** email/password for the demo account, plus Google sign-in.

### Who can sign up

- **No self sign-up:** only accounts created in the Firebase console, plus a demo account. Realistic for a clinic, where providers are invited rather than self-registered.
- **Open sign-up:** anyone can create an account. Easier for interviewers, but then anyone can see the data.

### Recording who made changes

- **Add `changedBy`:** store the provider's user ID or email on each `PatientStatusHistory` and `PatientFieldChange` row and show it in the drawer's history. This would need a schema change.
- **Don't record it:** history stays limited to what changed and when.
