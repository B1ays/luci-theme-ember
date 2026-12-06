# luci-theme-ember

Ember is a warm, dark-first theme for [LuCI](https://github.com/openwrt/luci), the OpenWrt web interface. It still uses LuCI's own widgets, so every page and app renders as expected.

[Русская версия](README.ru.md)

![Ember for OpenWrt LuCI](docs/promo/hero.png)

## Features

- Dark and light schemes. **Ember** follows the browser's preference and has a toggle in the header. **Ember Dark** and **Ember Light** always use one scheme.
- A sidebar menu with collapsible groups. On tablets and phones it becomes a drawer.
- Responsive layout:
  - on phones, wide tables turn into stacked cards and the page never scrolls sideways;
  - tab rows scroll horizontally;
  - Save & Apply buttons stay within reach.
- A redesigned login page.
- No extra dependencies beyond `luci-base`.

![Dark, light or automatic](docs/promo/schemes.png)

![One theme, every screen](docs/promo/responsive.png)

![Login page](docs/promo/login.png)

## Compatibility

| OpenWrt | Package format | Status |
|---|---|---|
| 25.12 | `apk` | Tested |
| 24.10 | `ipk` | Built by CI, not tested on a device yet |

The package is architecture independent (`all`), so one file fits every target.

## Installation

### Install script (recommended)

Run on the router over SSH. The script detects apk or opkg, adds the feed and its key, then installs the theme or updates it to the latest version:

```sh
wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh
```

Options go after `sh -s --`:

```sh
wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh -s -- -t ember-dark   # also switch to Ember Dark (or ember, ember-light)
wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh -s -- -r              # remove the theme, the feed and its key
```

### From the package feed

The feed is published on GitHub Pages: <https://b1ays.github.io/luci-theme-ember/>.

OpenWrt 25.12 and newer (apk):

```sh
wget -O /etc/apk/keys/ember.pem https://b1ays.github.io/luci-theme-ember/apk/ember.pem
echo "https://b1ays.github.io/luci-theme-ember/apk/packages.adb" >> /etc/apk/repositories.d/customfeeds.list
apk update
apk add luci-theme-ember
```

OpenWrt 24.10 (opkg):

```sh
wget -O /tmp/ember.pub https://b1ays.github.io/luci-theme-ember/ipk/ember.pub
opkg-key add /tmp/ember.pub
echo "src/gz ember https://b1ays.github.io/luci-theme-ember/ipk" >> /etc/opkg/customfeeds.conf
opkg update
opkg install luci-theme-ember
```

Once the feed is added, updates arrive through `apk upgrade` or `opkg upgrade`, or through **System → Software**.

### From a release file

Download the package from the [Releases](../../releases) page, copy it to the router and install it:

```sh
scp -O luci-theme-ember-*.apk root@192.168.1.1:/tmp/
apk add --allow-untrusted /tmp/luci-theme-ember-*.apk        # 25.12
opkg install /tmp/luci-theme-ember_*_all.ipk                 # 24.10
```

### Building from source

Add the repository to the OpenWrt build system or the SDK as a feed:

```sh
echo "src-git ember https://github.com/B1ays/luci-theme-ember.git" >> feeds.conf
./scripts/feeds update ember luci
./scripts/feeds install luci-theme-ember
make package/luci-theme-ember/compile V=s
```

Alternatively, clone it into `package/luci-theme-ember`.

## Usage

A fresh install makes Ember the active theme. To switch themes, open **System → System → Language and Style** and pick **Ember**, **Ember Dark** or **Ember Light**. From the shell:

```sh
uci set luci.main.mediaurlbase=/luci-static/ember   # or ember-dark / ember-light
uci commit luci
```

An upgrade keeps the theme you selected. Removing the package switches LuCI back to Bootstrap.

## Repository layout

```
Makefile                      OpenWrt package (luci.mk)
install.sh                    installer, also published next to the feed
htdocs/luci-static/ember/     stylesheets and logo
htdocs/luci-static/resources/ menu and login scripts
ucode/template/themes/ember/  header, footer and login templates
root/etc/uci-defaults/        registers the theme on first install
.github/workflows/build.yml   CI: build, feed, GitHub Pages, releases
```

## CI and publishing

`.github/workflows/build.yml` builds the package in the official OpenWrt SDK containers ([openwrt/gh-action-sdk](https://github.com/openwrt/gh-action-sdk)):

- **every push and pull request**: builds `apk` (25.12) and `ipk` (24.10) and uploads them as workflow artifacts;
- **a `v*` tag** (for example `v1.1.3`, which must match `PKG_VERSION` in the Makefile): signs the indexes, publishes the feed to GitHub Pages and attaches the packages to a GitHub release;
- **a manual run on `main`**: republishes the feed.

One-time setup of the repository:

1. **Settings → Pages → Source: GitHub Actions.**
2. **Settings → Secrets and variables → Actions**, add two secrets:
   - `APK_PRIVATE_KEY`: ECDSA P-256 key for the apk index:
     ```sh
     openssl ecparam -name prime256v1 -genkey -noout -out apk-private-key.pem
     ```
   - `USIGN_PRIVATE_KEY`: usign key for the opkg index. Generate it on any OpenWrt device or in the SDK:
     ```sh
     usign -G -c "luci-theme-ember feed" -s usign-private-key -p usign-public-key.pub
     ```
   Paste the whole contents of each file. The public keys are derived from these secrets and published next to the feed. Keep the keys: a new key forces every user to install the new public key.
3. Release: bump `PKG_VERSION` in the Makefile, commit, then `git tag v<version> && git push --tags`.

## Credits and license

- The templates are based on the LuCI Bootstrap theme (© Steven Barth, David Menting, Jo-Philipp Wich).
- Licensed under the [Apache License 2.0](LICENSE).
