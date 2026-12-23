#!/bin/sh
# PianoMaster — signature de PianoMaster.app, à lancer SUR UN MAC. Non essayé à ce jour.
# Essai local (signature sans identité, valable sur ce Mac) :   ./signer.sh PianoMaster.app
# Certificat Developer ID (adhésion Apple Developer) :          IDENTITE="Developer ID Application: …" ./signer.sh PianoMaster.app
# Notarisation ensuite : xcrun notarytool submit <zip> --keychain-profile <profil> --wait, puis xcrun stapler staple.
# Aucun identifiant ni mot de passe ne doit être écrit dans ce fichier.
set -eu
APP="${1:?Indiquez le chemin de PianoMaster.app}"
ICI="$(cd "$(dirname "$0")" && pwd)"
IDENTITE="${IDENTITE:--}"
[ -f "$APP/Contents/MacOS/PianoMaster" ] || { echo "Ce n'est pas PianoMaster.app : $APP"; exit 1; }
if [ "$IDENTITE" = "-" ]; then set -- ; else set -- --options runtime --timestamp; fi
signer() { codesign --force --sign "$IDENTITE" "$@"; }
# du contenu vers le contenant, comme le demande Apple
find "$APP/Contents/Frameworks" -type f \( -name '*.dylib' -o -name chrome_crashpad_handler -o -name ShipIt \) | while IFS= read -r f; do signer "$@" "$f"; done
find "$APP/Contents/Frameworks" -maxdepth 1 -name '*.framework' | while IFS= read -r f; do signer "$@" "$f"; done
find "$APP/Contents/Frameworks" -maxdepth 1 -name '*.app' | while IFS= read -r f; do signer "$@" --entitlements "$ICI/entitlements.plist" "$f"; done
signer "$@" --entitlements "$ICI/entitlements.plist" "$APP"
codesign --verify --deep --strict --verbose=2 "$APP"
echo "Signature vérifiée : $APP"
