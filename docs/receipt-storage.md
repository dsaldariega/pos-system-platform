# Digital receipts: local storage (v1.2.0 development)

Automatic receipt PDFs are saved to the app's persistent document directory, in `unipos-receipts/`. Example for a standalone Android installation:

```text
/data/user/0/com.dsaldariega.agrivetpos/files/unipos-receipts/universal-1.pdf
```

The actual path depends on the device and runtime. Settings → Checkout → Digital receipts shows the runtime URI. Files are private to the app and normally unavailable in Android's file manager. PDFs persist across ordinary app/device restarts, but clearing app data or uninstalling removes app-private storage.

After checkout or from Reports → Sales history → View transaction:
- **Save in UniPOS:** generate or regenerate the private copy.
- **Share PDF:** use Android sharing to send a copy to a compatible app.
- **Export to folder:** select or create a user-accessible folder with Android's system picker. Suggested location: Internal storage → Documents → UniPOS → Receipts. Select that folder and grant access. A separate PDF is created using a name such as UniPOS-universal-1.pdf. The system may append a suffix for repeat exports. Cancelling the picker makes no changes to the sale. The picker may restrict some root folders.

Automatic saving is enabled by default and can be disabled under Settings → Checkout. It never opens the folder picker. Export is manual, not an automatic external folder mirror.

JSON backups contain transaction data, not generated PDFs. Receipt preferences are device-local. Reset and restore invalidate queued receipt generation and attempt to clear local PDFs. Externally exported copies are not deleted by these operations. Recreated receipts use saved transaction amounts and lines with current business branding. These are non-fiscal receipts.

Validation pending: SDK-compatible expo-print installation / lockfile synchronization, successful native PDF output, Android folder permission grant/cancel and write failure, repeated exports, application restart, upgrade from 1.1.0, and reset/restore behavior. No new APK or production release was built for this change.
