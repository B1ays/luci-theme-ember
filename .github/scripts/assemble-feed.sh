#!/bin/sh
# Lay out the GitHub Pages site for the package feed.
#   assemble-feed.sh <dist> <site>
# <dist>/feed-apk and <dist>/feed-ipk are the SDK output (packages and signed index);
# APK_PRIVATE_KEY / USIGN_PRIVATE_KEY are the signing keys, their public halves are published.
set -eu

dist=$1
site=$2
url=${FEED_URL:-https://example.github.io/luci-theme-ember}
url=${url%/}

die() { echo "::error::$*" >&2; exit 1; }

[ -n "${APK_PRIVATE_KEY:-}" ] || die "APK_PRIVATE_KEY secret is not set: the apk feed would be unsigned"
[ -n "${USIGN_PRIVATE_KEY:-}" ] || die "USIGN_PRIVATE_KEY secret is not set: the ipk feed would be unsigned"
[ -f "$dist/feed-apk/packages.adb" ] || die "no packages.adb in $dist/feed-apk"
[ -f "$dist/feed-ipk/Packages.sig" ] || die "no Packages.sig in $dist/feed-ipk"

rm -rf "$site"
mkdir -p "$site/apk" "$site/ipk"
cp -r "$dist/feed-apk/." "$site/apk/"
cp -r "$dist/feed-ipk/." "$site/ipk/"

# Installer script, pointed at this feed
sed "s|^FEED=\${EMBER_FEED:-.*}\$|FEED=\${EMBER_FEED:-$url}|" install.sh >"$site/install.sh"
grep -q "^FEED=\${EMBER_FEED:-$url}\$" "$site/install.sh" || die "could not set the feed address in install.sh"

# apk (OpenWrt 25.12 and newer): ECDSA public key in PEM
printf '%s\n' "$APK_PRIVATE_KEY" | openssl ec -pubout -out "$site/apk/ember.pem" 2>/dev/null

# opkg (OpenWrt 24.10): usign public key, taken from the secret key file
printf '%s\n' "$USIGN_PRIVATE_KEY" | python3 -c '
import base64, sys
lines = [l for l in sys.stdin.read().splitlines() if l.strip()]
raw = base64.b64decode(lines[1])
if raw[:2] != b"Ed" or int.from_bytes(raw[4:8], "big") != 0:
    sys.exit("USIGN_PRIVATE_KEY must be an unencrypted usign/signify secret key")
fingerprint, public = raw[32:40], raw[72:104]
print("untrusted comment: Ember feed public key " + fingerprint.hex())
print(base64.b64encode(b"Ed" + fingerprint + public).decode())
' > "$site/ipk/ember.pub"

apk_file=$(cd "$site/apk" && ls luci-theme-ember-*.apk | head -n1)
ipk_file=$(cd "$site/ipk" && ls luci-theme-ember_*.ipk | head -n1)
version=${apk_file#luci-theme-ember-}
version=${version%.apk}

cat > "$site/index.html" <<EOF
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>luci-theme-ember feed</title>
<style>
	:root { color-scheme: dark; }
	body { margin: 0; padding: 40px 20px; background: #1f1c1a; color: #e9e1da; font: 15px/1.6 system-ui, sans-serif; }
	main { max-width: 760px; margin: 0 auto; }
	h1 { margin: 0 0 4px; font-size: 26px; }
	h2 { margin: 32px 0 8px; font-size: 18px; color: #f5a524; }
	p { color: #bfb3a8; }
	pre { background: #2a2522; border: 1px solid #3a332e; border-radius: 10px; padding: 14px 16px; overflow-x: auto; color: #f2ebe5; }
	a { color: #f5a524; }
</style>
</head>
<body>
<main>
<h1>luci-theme-ember</h1>
<p>Package feed for the Ember LuCI theme. Current version: <strong>$version</strong>.</p>

<h2>Quick install</h2>
<p>Adds the feed and its key, then installs or updates the theme. Works with apk and opkg.</p>
<pre>wget -qO- $url/install.sh | sh</pre>
<p>Pick a fixed scheme with <code>sh -s -- -t ember-dark</code> or <code>-t ember-light</code>; remove everything with <code>sh -s -- -r</code>.</p>

<h2>OpenWrt 25.12 and newer (apk)</h2>
<pre>wget -O /etc/apk/keys/ember.pem $url/apk/ember.pem
echo "$url/apk/packages.adb" &gt;&gt; /etc/apk/repositories.d/customfeeds.list
apk update
apk add luci-theme-ember</pre>

<h2>OpenWrt 24.10 (opkg)</h2>
<pre>wget -O /tmp/ember.pub $url/ipk/ember.pub
opkg-key add /tmp/ember.pub
echo "src/gz ember $url/ipk" &gt;&gt; /etc/opkg/customfeeds.conf
opkg update
opkg install luci-theme-ember</pre>

<h2>Single files</h2>
<p><a href="apk/$apk_file">$apk_file</a><br><a href="ipk/$ipk_file">$ipk_file</a></p>
</main>
</body>
</html>
EOF

touch "$site/.nojekyll"
echo "feed assembled in $site ($version)"
