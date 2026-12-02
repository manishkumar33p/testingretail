RETAILPRO – IMPLEMENTED MODULES AND LIMITATIONS

Implemented modules:
1. Multi-Store: add, edit, deactivate and remove branches; assigned employees must be transferred before a branch can be deleted.
2. My Team: employee business profiles, starting monthly salary, salary revisions, active/inactive status and branch assignment.
3. POS Billing: cart, item quantity, GST rates, additional charges, discount, customer/mobile, payment method, amount received, balance and change. Saving an invoice updates stock and stores the invoice record.
4. Invoice: print-ready invoice; use browser Print → Save as PDF.
5. Payroll: base salary, incentives, deductions, monthly payroll finalization and printable salary slips.
6. Firebase: Email/Password Authentication, workspace-scoped Firestore data sync, Super Admin workspace list.
7. Owner provisioning: Super Admin callable Cloud Function creates an Auth account and active workspace; Owner sets password through Firebase Password Reset email.

Important limitations:
- Employee My Team records do not yet provision Firebase Authentication login accounts.
- Payment method selection records the method and amount; it does not initiate a bank/UPI/card payment.
- Fine-grained employee module permissions need implementation and testing.
- Attendance photos are not yet migrated to Cloud Storage.
- PDF creation uses browser Print → Save as PDF.
