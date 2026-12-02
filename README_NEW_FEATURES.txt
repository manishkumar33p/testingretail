RETAILPRO – MODULES AND CURRENT BACKEND STATUS

The current React app includes:
- My Team employee business profiles, salary history and branch assignment.
- Multi-Store branch management.
- POS Billing, GST rates, discounts, payment recording and printable invoices.
- Payroll records and printable salary slips.
- Inventory, Customers, Suppliers, Purchases, Leads & Follow-ups, Attendance, Reports, Settings and other workspace modules.
- Firebase Authentication login and Firestore workspace data sync.
- Super Admin Cloud Function flow to create Owner Authentication accounts and active workspaces.

Important distinctions:
- Employee profiles are saved to the workspace, but Firebase Authentication employee login provisioning is not implemented yet.
- POS payment methods are recorded in the app; no bank, UPI, card terminal or payment gateway is connected.
- Invoice and salary slip PDFs use the browser Print dialog → Save as PDF.
- Employee role permissions are not yet restricted module-by-module.
