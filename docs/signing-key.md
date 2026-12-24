# The signing key

Android only installs an update over an older version if both were signed with the same key. The release workflow reads the key from two repository secrets. The repository's owner makes it once, on their own computer.

**Keep a private copy.** If the key is lost, no later version can be installed over the app on your phone. You would have to uninstall it, which deletes its data. Never commit the key or paste it into an issue or a chat.

## 1. Make the key

You need a terminal with `openssl`:

- **Mac or Linux:** open Terminal.
- **Windows:** install [Git for Windows](https://gitforwindows.org), then open **Git Bash** from the Start menu.

Paste this whole block and press Enter:

```bash
cd ~ && mkdir exerciser-signing && cd exerciser-signing &&
openssl rand -hex 24 > password.txt &&
MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:4096 -sha256 -days 18250 -nodes -subj "/CN=Exerciser" -keyout private.pem -out certificate.pem &&
openssl pkcs12 -export -name exerciser -inkey private.pem -in certificate.pem -passout file:password.txt -out signing.p12 &&
openssl base64 -A -in signing.p12 -out key.txt &&
openssl pkcs12 -in signing.p12 -passin file:password.txt -noout &&
rm private.pem certificate.pem && echo "Done"
```

It ends with `Done`, and your home folder now has an `exerciser-signing` folder holding `key.txt`, `password.txt` and `signing.p12`. If it says the folder already exists, you have made a key before: use that one.

## 2. Add it to GitHub

1. Open [Settings → Secrets and variables → Actions](https://github.com/henryarmando/Exerciser/settings/secrets/actions) in the repository.
2. Press **New repository secret**. Name it `ANDROID_SIGNING_KEY`, paste everything in `key.txt` as the secret (it is one very long line), and press **Add secret**.
3. Press **New repository secret** again. Name it `ANDROID_SIGNING_PASSWORD`, paste the line in `password.txt`, and press **Add secret**.

Both files must come from the same run of the block above. If you ever replace one secret, replace both.

## 3. Keep a copy

Save the `exerciser-signing` folder somewhere private that isn't only on this computer, such as a password manager. GitHub never shows a secret again after you add it.
