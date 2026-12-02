# RetailPro – NISS Technology

RetailPro is a React + Firebase multi-workspace retail management application.

## Firebase project

- Firebase Project ID: `retail-e714f`
- Firestore region: `asia-south2`
- Cloud Functions region: `asia-south2`
- Authentication: Firebase Email/Password
- Frontend: Create React App (`react-scripts`)

## New Owner creation flow

The Super Admin now creates an Owner directly from **Platform Admin → Create Shop & Owner Account**.

1. Super Admin enters Shop Name, Business Category, Owner Name, Owner Email, phone and address.
2. The callable Cloud Function `createOwnerWorkspace` checks the signed-in user's Firestore profile and permits only `role: "superadmin"`.
3. Firebase Admin SDK creates the Owner Authentication account with an undisclosed random initial password.
4. In one Firestore transaction, the function creates `users/{ownerUid}` and an active `workspaces/{workspaceId}` document.
5. The frontend sends a Firebase Password Reset email to the Owner. The Owner uses the secure link to set their own password.
6. The Super Admin's browser session is not replaced and no password is stored in Firestore.

No Owner Registration URL or pending-registration claim flow is used for new accounts. Older pending invitation documents are left untouched; they are not automatically deleted or activated.

## Deploy Cloud Functions

Requirements:
- The `retail-e714f` Firebase project must be on the Blaze plan.
- Node.js 20.
- Firebase CLI installed and logged in.
- Billing account linked to the `retail-e714f` project.

From the project root:

```bash
npm install
npm install -g firebase-tools
firebase login
firebase use retail-e714f
cd functions
npm install
cd ..
firebase deploy --only functions
```

The function is deployed in `asia-south2`. The first deployment may ask to enable Google Cloud APIs or confirm billing.

## Run the React app

From the project root:

```bash
npm install
npm start
```

Production build:

```bash
npm run build
```

## Firebase Console checks

1. Authentication → Sign-in method: enable Email/Password.
2. Authentication → Settings → Authorized domains: include `localhost` for local testing and `testingretail.vercel.app` (or the final production domain) for the deployed app.
3. Authentication → Templates → Password reset: customize the sender/name/message if desired.
4. Firestore rules must allow the signed-in Super Admin to list `workspaces`, allow each user to read their own `users/{uid}` profile, and allow workspace members to read their own workspace. The Cloud Function uses Admin SDK and bypasses client Firestore rules.
5. Keep Storage rules in production mode until the app is intentionally integrated with Cloud Storage. The current app does not yet upload attendance photos to the new Storage bucket.

## Important security notes

- Never put a Firebase Admin SDK service-account key in the React app.
- The callable function checks the authenticated user's Firestore role on every request.
- Passwords are managed by Firebase Authentication. They are never written to Firestore or LocalStorage.
- Firebase Password Reset email is sent by the frontend after the callable function creates the account. If email sending fails, the Admin Console provides a resend action. Check Authorized Domains and Firebase Authentication email templates.
- The existing Super Admin profile and existing Firestore data are not deleted or reset by this update.
- Do not publish a replacement Firestore rules file without first comparing it with the rules currently live in Firebase Console.

## Existing limitations not silently changed

- Employee Management currently saves employee business profiles; it does not yet create Firebase Authentication accounts for employees. That needs its own callable backend flow.
- Current Firestore subcollection rules allow workspace members broad read/write access. Fine-grained employee permissions still need a separate design and security test.
- The new Cloud Storage bucket is created in production mode, but the current app has not yet migrated attendance photos to Storage.
- The React production build and live Firebase end-to-end test still need to be run in the user's Windows environment after dependencies are installed and the function is deployed.
