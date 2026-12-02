RETAILPRO – RESPONSIVE UI AND INVENTORY UPDATE

- Inventory stock can be edited directly from the Stock column using Edit / Save / Cancel.
- Responsive navigation opens from the menu button on phones and tablets.
- Forms, cards and tables have mobile-width adjustments; wide tables can scroll horizontally.
- Current signed-in workspace records are synced through Firebase Firestore, not treated as a shared LocalStorage database. LocalStorage is only a convenience cache.

Run:
1. Extract the project ZIP.
2. Open the project root (the folder containing package.json).
3. Run `npm install`.
4. Run `npm start`.

For the new Super Admin → Owner Account flow, also deploy the Cloud Function. See README.md and FIREBASE_SETUP_HINDI.txt.
