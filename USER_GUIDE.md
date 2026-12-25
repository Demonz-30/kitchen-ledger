# Kitchen Ledger User Guide

Kitchen Ledger tracks kitchen operations and finance on the device. The interface is available in Indonesian and English. Names below follow the Indonesian labels shown by the default language.

## First launch and sign-in

1. On first launch, create the Owner account with a name and PIN of at least four digits.
2. On later launches, choose the local user and enter that user's PIN.
3. To join an existing local team, use **Tukar Kode Undangan**, enter a valid invitation code, name, and PIN. Invitation codes are created in Team settings and have an expiry and one-time redemption.
4. Keep the PIN private. Team members and records are stored on this device; there is no cross-device cloud sign-in.

## Daily kitchen workflow

### Set up inventory and recipes

1. Open **Stok** or **Inventory** and add each ingredient with its unit and relevant stock details.
2. Use the ingredient, batch, movement, and stock-opname tabs to review stock. Record waste or adjustments when counts change.
3. Open **Resep** or **Recipes**, add a recipe, enter its ingredients, quantities, instructions, and allergen information, then save it. Recipe costing uses the entered ingredient quantities and prices.

### Order supplies

1. Open **Pengadaan** or **Procurement** and create a purchase order.
2. Add supplier and line items, then save the order in its available status.
3. Mark an order as received when the delivery arrives. Receipt creates ingredient batches; review the resulting stock and any cash-flow entry.
4. Use the shopping list tab to review suggested items based on stock settings.

### Record production

1. Open **Produksi** or **Production** and create a production entry using a saved recipe.
2. Start the production entry when work begins.
3. Complete it after cooking. Completion consumes available ingredient stock according to the app's FIFO workflow. Record leftovers or waste where applicable.

### Record income, spending, and reimbursements

1. Open **Keuangan** or **Finance** to add an income or expense with its date, amount, category, and notes.
2. For itemized spending, enter the purchased items and funding source. Use the personal-advance fields when a staff member pays out of pocket.
3. Open the Talangan view to review personal advances and record a partial or full reimbursement.
4. Check the dashboard and finance reports to review balances and activity. Confirm figures against source receipts.

### Food safety and team

- In **Keamanan Pangan** or **Food Safety**, record equipment temperatures and cleaning activity, and review the allergen information and expiry alerts.
- In **Tim** or **Team**, manage members and roles, create and revoke invitations, assign tasks, and use opening, closing, or shift checklists. Available actions depend on the current user's role.

## Reports and exports

Open **Laporan** or **Reports**, select the available date period, and review the totals and breakdowns. Export Excel for spreadsheet analysis or PDF for a printable report. On Android, the app's PDF saver writes to Downloads; in a browser, the browser handles the file download.

## Settings, backup, and restore

1. Open **Pengaturan** or **Settings** to change language, theme, appearance, and notification sound preferences.
2. In **Database, Backup & Restore**, choose **Backup ZIP** and keep the generated file somewhere safe.
3. On the destination install, choose **Restore (.zip / .json)** and select the backup file. Restore replaces current app data; export a fresh backup first if you may need the current records.
4. Use **Cek Integritas DB** to run the available local integrity check.

Backups may include sensitive financial, staff, and receipt data. Store and share them carefully. Cloud synchronization is not available, so backups are the supported way to move records between devices.

## Installing an Android release APK

Get the APK and checksum from the same trusted release source. Verify the checksum, open the APK on Android, and allow installation from that source only if you trust it. Android may request permission for the browser or file manager to install apps. Never install an APK whose source or checksum you cannot verify.
