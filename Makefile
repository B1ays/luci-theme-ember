#
# Ember theme for LuCI
# Licensed to the public under the Apache License 2.0.
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Ember Theme (dark / light, amber accent)
LUCI_DEPENDS:=+luci-base
PKG_VERSION:=1.1.3
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

define Package/luci-theme-ember/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	for v in ember-dark ember-light; do
		[ -L /www/luci-static/$$v ] && rm -f /www/luci-static/$$v
		[ -L /usr/share/ucode/luci/template/themes/$$v ] && rm -f /usr/share/ucode/luci/template/themes/$$v
	done
	uci -q delete luci.themes.Ember
	uci -q delete luci.themes.EmberDark
	uci -q delete luci.themes.EmberLight
	case "$$(uci -q get luci.main.mediaurlbase)" in
		/luci-static/ember*) uci -q set luci.main.mediaurlbase=/luci-static/bootstrap ;;
	esac
	uci commit luci
}
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
