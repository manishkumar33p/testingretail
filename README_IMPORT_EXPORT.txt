RETAILPRO - CSV IMPORT / EXPORT UPDATE

NEW FEATURES
- Inventory page: Import CSV and Export CSV.
- Customers page: Import CSV and Export CSV.
- Imports add rows to the currently logged-in shop's local demo data.
- Exports download the currently visible collection as a CSV file.
- CSV files are UTF-8 with BOM for Excel compatibility.

SAMPLE DATA
- sample-data/interior_decor_inventory_100.csv : exactly 100 interior/decor inventory records.
- sample-data/sample_customers_100.csv : 100 fictitious demo customer records.

HOW TO TEST
1. Start the project and log in to a shop account.
2. Open Inventory > Import CSV and select interior_decor_inventory_100.csv.
3. Open Customers > Import CSV and select sample_customers_100.csv.
4. Use Export CSV to download the currently stored products/customers.

IMPORTANT
- This remains a frontend-only local demo. Records are stored in browser Local Storage.
- Importing the same sample file more than once appends duplicate demo rows. Clear the shop demo data first or avoid repeated imports.
- Firebase/backend sync has not been added in this update.
