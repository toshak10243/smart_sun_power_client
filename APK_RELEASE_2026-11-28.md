# Android release 1.0.3+4

- Package: `com.example.solar_crm_mobile`
- Version name: `1.0.3`; version code: `4`.
- Release artifact: `solar_crm_mobile/build/app/outputs/flutter-apk/app-release.apk`.
- Public name: `solar_crm.apk`.
- Public URL: https://smartsunpower.tech/solar_crm.apk
- SHA-256: `92e6f0fab289cd618c7e7d25761b60003d7b96b7e235294fc385675d7d2d3747`.
- Signing certificate SHA-256: `6569fc935a886034682176d31020777cc77d82bca652f5d229407a2c724c407a`.
- Certificate matches the previously published APK. Existing signing configuration uses the Android Debug certificate; it was retained for installed-app update compatibility.
- Flutter release build successful; apksigner verification successful; aapt confirms version/package.
- Local frontend public/dist APK copies updated to preserve the release during future frontend deployment.
- Backend update metadata is 1.0.3/build 4. Old builds report update available; build 4 reports up to date. Update remains optional.
- Publication uses APK checksum verification, timestamped backups of the old APK and settings controller, then publishes APK before updating backend metadata.
