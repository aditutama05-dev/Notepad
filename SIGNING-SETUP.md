# Android Release Signing Setup

A persistent Android signing key prevents every release from receiving a different temporary debug certificate. Configure this once before publishing the next production APK.

## Private files prepared for the repository owner

The release keystore is a PKCS#12 file with alias `notepad-release`. Download the private `notepad-release.p12` file provided with these setup instructions and keep at least two offline backups. Never upload it to the repository, a public issue, or a GitHub Release. The matching `GITHUB_ACTIONS_SECRETS.txt` file contains the encoded keystore and password; keep it private. Never upload it to the repository, a public issue, or a GitHub Release.

The companion `GITHUB_ACTIONS_SECRETS.txt` file contains the two values needed below. Treat that file as a password file.

## Add the two repository secrets

1. Open this repository on GitHub.
2. Go to **Settings → Secrets and variables → Actions**.
3. Under **Repository secrets**, choose **New repository secret**.
4. Create `ANDROID_KEYSTORE_BASE64`. Copy only the long value after `ANDROID_KEYSTORE_BASE64=` from the private secrets text file.
5. Create `ANDROID_KEYSTORE_PASSWORD`. Copy only the value after `ANDROID_KEYSTORE_PASSWORD=`.
6. Do not add the values to README, source files, workflow logs, or commit history.

The workflow uses alias `notepad-release` and the same password for the keystore and key entry. The prepared certificate SHA-256 fingerprint is `1D:0C:89:62:F3:BE:CE:BB:8B:68:89:CD:1B:B5:32:6A:20:EF:81:6B:00:58:DF:F7:5D:D4:29:4E:2A:D0:BD:62`. GitHub encrypts repository secrets and exposes them only to the release workflow.

## Publish a signed release

After both secrets have been saved, open **Actions → Build Android APK and publish release → Run workflow**, enter a new unused version tag (for example `v1.0.2`), and run it. The workflow builds the unsigned release variant, aligns it, signs it with the persistent key, verifies the APK certificate, and only then uploads it to GitHub Releases.

The workflow intentionally stops if either secret is missing. It will not silently publish a temporary debug-signed APK.

## Verify the signing identity

The first successful release log prints the APK signer certificate SHA-256 fingerprint. Keep that fingerprint with the private keystore backup. Every future APK update must report the same fingerprint.

If the keystore or its password is lost, Android will not accept a differently signed APK as an in-place update. The user would have to export their notes, uninstall the old app, and install a newly signed app, which can delete local app data.
