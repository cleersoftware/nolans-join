#!/bin/sh
# Installs Nolan's Join on macOS or Linux: downloads the app, puts it with your other apps, adds an icon.
#
#   curl -fsSL https://raw.githubusercontent.com/cleersoftware/nolans-join/main/install.sh | sh
#
# Run it again to update. Your career is kept in "Nolan's Join" in your home folder.
# To remove the app:  curl -fsSL <same link> | sh -s -- --uninstall
set -eu

REPO="${NOLANS_JOIN_REPO:-cleersoftware/nolans-join}"
FROM="${NOLANS_JOIN_DOWNLOADS:-https://github.com/$REPO/releases/latest/download}"

say() { printf '%s\n' "$*"; }
stop() { printf 'Not installed: %s\n' "$*" >&2; exit 1; }

# Everything is in a function, so a download that breaks off halfway runs nothing.
main() {
    [ "$(id -u)" -ne 0 ] || [ -n "${NOLANS_JOIN_AS_ROOT:-}" ] || stop "run this as yourself, without sudo."
    system=$(uname -s)
    case "$system" in
        Darwin)
            # An Intel Terminal on an Apple Silicon Mac says x86_64, so ask the hardware.
            if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then file=NolansJoin-macos-arm64.zip; else file=NolansJoin-macos-intel.zip; fi
            apps=/Applications
            { [ -w "$apps" ] && [ ! -d "$HOME/Applications/Nolan's Join.app" ]; } || apps="$HOME/Applications"
            target="$apps/Nolan's Join.app" ;;
        Linux)
            [ "$(uname -m)" = x86_64 ] || stop "there is no ready-made app for $(uname -m) yet. The README shows how to run it with Python."
            file=NolansJoin-linux.tar.gz
            data="${XDG_DATA_HOME:-$HOME/.local/share}"
            target="$data/nolans-join"
            entry="$data/applications/nolans-join.desktop" ;;
        *) stop "this script is for macOS and Linux. On Windows, use install.ps1." ;;
    esac

    if [ "${1:-}" = --uninstall ]; then
        rm -rf "$target"
        [ "$system" = Darwin ] || rm -f "$entry" "$HOME/.local/bin/nolans-join"
        say "Nolan's Join is removed. Your career is still in \"$HOME/Nolan's Join\". Delete that folder if you don't need it."
        return
    fi

    command -v curl >/dev/null || stop "curl is missing."
    if pgrep -f "$target/|$HOME/.local/bin/nolans-join" >/dev/null 2>&1; then stop "Nolan's Join is open. Close it and run this again."; fi
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    trap 'exit 1' INT TERM
    say "Downloading Nolan's Join..."
    curl -fL --progress-bar -o "$work/$file" "$FROM/$file" || stop "could not download $FROM/$file"

    mkdir "$work/new"
    if [ "$system" = Darwin ]; then
        ditto -x -k "$work/$file" "$work/new" || stop "the download is damaged. Try again."
        [ -d "$work/new/NolansJoin.app" ] || stop "the download doesn't contain the app."
        mkdir -p "$apps"
        rm -rf "$target"
        mv "$work/new/NolansJoin.app" "$target"
        say "Installed in $apps. Find Nolan's Join in Launchpad or Spotlight."
        [ -n "${NOLANS_JOIN_NO_OPEN:-}" ] || open "$target"
    else
        tar -xzf "$work/$file" -C "$work/new" || stop "the download is damaged. Try again."
        [ -x "$work/new/NolansJoin/NolansJoin" ] || stop "the download doesn't contain the app."
        mkdir -p "$data/applications" "$HOME/.local/bin"
        rm -rf "$target"
        mv "$work/new/NolansJoin" "$target"
        ln -sf "$target/NolansJoin" "$HOME/.local/bin/nolans-join"
        cat > "$entry" <<ENTRY
[Desktop Entry]
Type=Application
Name=Nolan's Join
Comment=A career game about SQL
Exec="$target/NolansJoin"
Icon=$target/_internal/desktop/icon.png
Terminal=false
Categories=Game;Education;
ENTRY
        update-desktop-database "$data/applications" >/dev/null 2>&1 || true
        say "Installed. Find Nolan's Join in your app menu, or type nolans-join."
    fi
}

main "$@"
