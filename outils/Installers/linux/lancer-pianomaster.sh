#!/bin/sh
# PianoMaster — lanceur de la version portable Linux, depuis n'importe quel dossier.
# Le bac à sable de sécurité de Chromium a besoin soit des espaces de noms utilisateur (restreints par défaut sous
# Ubuntu 24.04), soit d'un « chrome-sandbox » appartenant à root avec le bit setuid. Ce script l'explique au lieu de
# désactiver la sécurité en silence. Le paquet .deb règle ce point à l'installation.
ICI="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
SANDBOX="$ICI/chrome-sandbox"
if [ "$(stat -c %u "$SANDBOX" 2>/dev/null)" != "0" ] || [ ! -u "$SANDBOX" ]; then
  if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" = "1" ] || [ "$(cat /proc/sys/kernel/unprivileged_userns_clone 2>/dev/null)" = "0" ]; then
    MESSAGE="PianoMaster : le bac à sable de sécurité doit être autorisé une fois (droits administrateur) :
  sudo chown root:root \"$SANDBOX\" && sudo chmod 4755 \"$SANDBOX\"
Ou installez le paquet .deb, qui le fait automatiquement."
    echo "$MESSAGE" >&2
    if [ ! -t 2 ] && command -v zenity >/dev/null 2>&1; then zenity --error --no-markup --title=PianoMaster --text="$MESSAGE" 2>/dev/null; fi
    exit 1
  fi
fi
exec "$ICI/pianomaster" "$@"
