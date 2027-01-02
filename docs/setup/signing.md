# Signing apps

Keep certificates and passwords in your pipeline's secret store, never in the repository.

| Platform | You need | Notes |
| --- | --- | --- |
| Windows | A code signing certificate or a cloud signing service | Without it Windows warns on install |
| macOS and iOS | An Apple Developer account (yearly fee) | Needed to sign and notarise |
| Android | A keystore you create with `keytool` | Back it up: losing it means you cannot update the app |
