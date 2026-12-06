#!/bin/sh
# Install or update luci-theme-ember from its package feed.
#
#   wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh
#   wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh -s -- -t ember-dark
#
# Options:
#   -t THEME  make THEME the active LuCI theme: ember, ember-dark or ember-light
#   -r        remove the theme, the feed and its key
#   -h        show this help
#
# The feed address can be overridden with EMBER_FEED.

set -eu

FEED=${EMBER_FEED:-https://b1ays.github.io/luci-theme-ember}
FEED=${FEED%/}
PKG=luci-theme-ember

if [ -t 1 ]; then
	c_info='\033[1;33m' c_err='\033[1;31m' c_off='\033[0m'
else
	c_info= c_err= c_off=
fi
info() { printf "${c_info}==>${c_off} %s\n" "$*"; }
die() { printf "${c_err}Error:${c_off} %s\n" "$*" >&2; exit 1; }

usage() {
	cat <<EOF
Install or update $PKG from $FEED

Usage: install.sh [-t THEME] [-r] [-h]
  -t THEME  make THEME the active LuCI theme: ember, ember-dark or ember-light
  -r        remove the theme, the feed and its key
  -h        show this help

Piped from wget, pass options after 'sh -s --':
  wget -qO- $FEED/install.sh | sh -s -- -t ember-dark
EOF
	exit "${1:-0}"
}

theme=
remove=0
while getopts "t:rh" opt; do
	case $opt in
	t) theme=$OPTARG ;;
	r) remove=1 ;;
	h) usage 0 ;;
	*) usage 1 ;;
	esac
done

case $theme in
'' | ember | ember-dark | ember-light) ;;
*) die "unknown theme '$theme': use ember, ember-dark or ember-light" ;;
esac

[ "$(id -u)" = 0 ] || die "run this script as root"
[ -f /etc/openwrt_release ] || die "this does not look like OpenWrt"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

fetch() {
	wget -q -O "$2" "$1" || die "cannot download $1"
}

# Add a line to a file unless it is already there.
add_line() {
	touch "$2"
	grep -qxF "$1" "$2" || printf '%s\n' "$1" >>"$2"
}

# Drop every line of a file that contains the feed address.
drop_feed() {
	[ -f "$1" ] || return 0
	grep -vF "$FEED/" "$1" >"$tmp/list" || true
	cat "$tmp/list" >"$1"
}

if command -v apk >/dev/null 2>&1; then
	pm=apk
	list=/etc/apk/repositories.d/customfeeds.list
	key=/etc/apk/keys/ember.pem
elif command -v opkg >/dev/null 2>&1; then
	pm=opkg
	list=/etc/opkg/customfeeds.conf
else
	die "neither apk nor opkg was found"
fi

if [ "$remove" = 1 ]; then
	info "Removing $PKG"
	if [ "$pm" = apk ]; then
		apk del "$PKG" || true
		rm -f "$key"
	else
		opkg remove "$PKG" || true
		if wget -q -O "$tmp/ember.pub" "$FEED/ipk/ember.pub"; then
			opkg-key remove "$tmp/ember.pub" >/dev/null 2>&1 || true
		fi
	fi
	drop_feed "$list"
	rm -f /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null || true
	info "Done. LuCI uses Bootstrap again."
	exit 0
fi

if [ "$pm" = apk ]; then
	info "Adding the feed key ($key)"
	fetch "$FEED/apk/ember.pem" "$tmp/ember.pem"
	mkdir -p /etc/apk/keys
	cp "$tmp/ember.pem" "$key"

	info "Adding the feed ($list)"
	mkdir -p "${list%/*}"
	add_line "$FEED/apk/packages.adb" "$list"

	info "Updating package lists"
	apk update

	# Touch only the theme: no blanket upgrade of LuCI or other packages.
	# 'apk add' also drops a version pin left in /etc/apk/world.
	if apk info -e "$PKG" >/dev/null 2>&1; then
		info "Updating $PKG"
		apk add "$PKG"
		apk upgrade "$PKG"
	else
		info "Installing $PKG"
		apk add "$PKG"
	fi
	version=$(apk list --installed "$PKG" 2>/dev/null | sed -n "s/^$PKG-\([^ ]*\) .*/\1/p" | head -n1)
else
	info "Adding the feed key"
	fetch "$FEED/ipk/ember.pub" "$tmp/ember.pub"
	opkg-key add "$tmp/ember.pub" >/dev/null

	info "Adding the feed ($list)"
	add_line "src/gz ember $FEED/ipk" "$list"

	info "Updating package lists"
	opkg update

	if opkg list-installed "$PKG" | grep -q "^$PKG "; then
		info "Updating $PKG"
		opkg upgrade "$PKG"
	else
		info "Installing $PKG"
		opkg install "$PKG"
	fi
	version=$(opkg list-installed "$PKG" | sed -n "s/^$PKG - //p")
fi

if [ -n "$theme" ]; then
	info "Switching LuCI to $theme"
	uci set luci.main.mediaurlbase="/luci-static/$theme"
	uci commit luci
fi

rm -f /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null || true

info "$PKG ${version:-} is installed. Reload LuCI in the browser."
info "Updates arrive with '$pm upgrade' or System > Software."
