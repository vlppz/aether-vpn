#!/usr/bin/env bash
# Builds an Arch Linux pacman package from the current working tree.
#
#   scripts/build-arch-pkg.sh
#   sudo pacman -U dist/arch/aether-vpn-<version>-1-x86_64.pkg.tar.zst
#
# Requires makepkg (base-devel) and the PKGBUILD's makedepends. Run as a
# normal user (makepkg refuses to run as root).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PKGBUILD_SRC="$ROOT/packaging/arch/PKGBUILD"
OUTDIR="$ROOT/dist/arch"
PKGVER=""
PKGREL=""

usage() {
  cat <<'EOF'
Usage: scripts/build-arch-pkg.sh [options]

Build an Arch Linux package from the current working tree.

Options:
  --pkgver <version>   Override pkgver from packaging/arch/PKGBUILD
  --pkgrel <release>   Override pkgrel from packaging/arch/PKGBUILD
  -o, --output <dir>   Output directory (default: dist/arch)
  -h, --help           Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --pkgver)
      PKGVER="${2:?--pkgver needs a value}"
      shift 2
      ;;
    --pkgrel)
      PKGREL="${2:?--pkgrel needs a value}"
      shift 2
      ;;
    -o|--output)
      OUTDIR="${2:?--output needs a value}"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "error: unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ "$(id -u)" -eq 0 ]]; then
  echo "error: makepkg must not run as root; run this script as a normal user" >&2
  exit 1
fi

command -v makepkg >/dev/null || {
  echo "error: makepkg not found (install base-devel)" >&2
  exit 1
}
command -v cargo >/dev/null || {
  echo "error: cargo not found (install rust)" >&2
  exit 1
}
command -v node >/dev/null || {
  echo "error: node not found (install nodejs)" >&2
  exit 1
}
command -v pnpm >/dev/null || {
  echo "error: pnpm not found (install pnpm)" >&2
  exit 1
}

[[ -n "$PKGVER" ]] || PKGVER="$(sed -n 's/^pkgver=//p' "$PKGBUILD_SRC")"
[[ -n "$PKGREL" ]] || PKGREL="$(sed -n 's/^pkgrel=//p' "$PKGBUILD_SRC")"

if [[ ! "$PKGVER" =~ ^[0-9A-Za-z._+]+$ || ! "$PKGREL" =~ ^[0-9]+$ ]]; then
  echo "error: invalid pkgver '$PKGVER' or pkgrel '$PKGREL'" >&2
  exit 1
fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/aether-arch-pkg.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

echo "→ staging working tree (aether-vpn-$PKGVER)"
STAGE="$WORK/stage/aether-vpn-$PKGVER"
mkdir -p "$STAGE"
tar -C "$ROOT" \
  --exclude=.git \
  --exclude=target \
  --exclude=node_modules \
  --exclude=ui/dist \
  --exclude=src-tauri/binaries \
  --exclude=src-tauri/resources \
  --exclude=src-tauri/gen \
  --exclude=dist \
  --exclude='*.pkg.tar*' \
  -cf - . | tar -C "$STAGE" -xf -

tar -C "$WORK/stage" --sort=name --mtime='UTC 2020-01-01' \
  --owner=0 --group=0 --numeric-owner \
  -czf "$WORK/aether-vpn-$PKGVER.tar.gz" "aether-vpn-$PKGVER"

mkdir -p "$WORK/pkgsrc"
sed -e "s/^pkgver=.*/pkgver=$PKGVER/" \
    -e "s/^pkgrel=.*/pkgrel=$PKGREL/" \
    "$PKGBUILD_SRC" > "$WORK/pkgsrc/PKGBUILD"
cp "$WORK/aether-vpn-$PKGVER.tar.gz" "$WORK/pkgsrc/"

mkdir -p "$OUTDIR"
OUTDIR="$(cd "$OUTDIR" && pwd)"

echo "→ building package with makepkg"
(
  cd "$WORK/pkgsrc"
  export AETHER_LOCAL_SOURCE=1
  export PKGDEST="$OUTDIR"
  makepkg --force --cleanbuild --noconfirm
)

pkgfile="$(find "$OUTDIR" -maxdepth 1 -name "aether-vpn-$PKGVER-$PKGREL-*.pkg.tar.zst" -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)"
if [[ -z "$pkgfile" ]]; then
  echo "error: makepkg finished but no package was found in $OUTDIR" >&2
  exit 1
fi

echo
echo "✓ package: $pkgfile"
echo "  install: sudo pacman -U \"$pkgfile\""
