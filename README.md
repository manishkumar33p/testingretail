# RetailPro – Firebase Owner Registration Update

This is an update to the existing React RetailPro project, not a new app.

## What changed
- Super Admin creates a pending shop workspace and copies an Owner Registration link.
- Owner creates their own Firebase Email/Password account.
- Firebase sends an email verification link.
- After email verification, Owner completes registration; Firestore atomically creates `users/{uid}` and activates/claims the invited workspace.
- Owner passwords are never stored in Firestore or shown to Super Admin.

## Setup
1. Keep a backup of your current project and Firestore data.
2. In Firebase Console > Authentication, enable Email/Password.
3. Ensure `localhost` is an Authorized Domain for local testing. Add your deployed domain before sending links to remote owners.
4. Review `firestore.rules.example` against your existing data, then publish the rules. These rules preserve existing user documents and allow the verified owner-claim flow.
5. In this folder run `npm ci`, then `npm start`.
6. Sign in as the existing Super Admin. Create a workspace and send the copied registration link to its invited owner email.
7. Owner opens link, creates password, verifies email, returns to the page, checks verification, and completes registration.

## Important
- Localhost registration links only work on the same computer. Deploy the app to a domain and authorize that domain before inviting remote shop owners.
- Existing Firebase Auth accounts cannot be recreated with the same email; an existing-account claim flow is not included yet.
- Employee Auth provisioning and granular employee permissions are not included in this update.
- `npm ci` timed out in the preparation environment, so a production build and live Firebase end-to-end test are NOT certified. Run `npm ci` and `npm run build` on your Windows machine before use.
- Review the full Hindi instructions in `FIREBASE_SETUP_HINDI.txt` and `CHANGELOG_OWNER_REGISTRATION.txt`.
