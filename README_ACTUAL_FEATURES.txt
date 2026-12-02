RETAILPRO UPDATE - ACTUAL IMPLEMENTED FEATURES

1) Multi-Store: Owner -> Multi-Store. Add, edit, deactivate, and remove branches. A branch with assigned employees cannot be deleted until those employees are transferred.
2) Employees: Owner -> My Team. Create an employee directly, set starting monthly salary, assign initial branch, generate or set login ID/password, change salary, activate/deactivate, and transfer employee between branches.
3) POS Billing: Owner/staff -> POS Billing. Add products to cart, change quantity, select GST separately for each item (0,2,5,10,12,18,28 or custom Other), add multiple named extra charges (Other 1, Other 2...), discount, customer/mobile, payment method, amount received, balance due and change. Saving the invoice reduces stock and saves the invoice record.
4) Invoice: After saving, a print-ready invoice opens automatically. In the browser print dialog choose "Save as PDF" to generate a PDF file. Reprint / Save PDF is available for the last invoice in the current POS session.
5) Payroll: Owner -> Payroll. Set monthly basic salary, incentive/bonus, deduction, finalize the month's payroll, and open a printable salary slip. In the browser print dialog choose "Save as PDF".

IMPORTANT LIMITATIONS:
- This remains a local browser demo using LocalStorage, not a cloud-synced multi-user system.
- Payment method selection records the payment method and amount received; it does not connect to a bank, UPI app, card terminal, or payment gateway.
- Browser Print -> Save as PDF is used for PDF generation; no third-party PDF service is required.
- Employee branch assignment is stored in the employee record. Separate per-branch data access restrictions are not part of this local demo.
