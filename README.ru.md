# luci-theme-ember

Ember — тёплая тема для [LuCI](https://github.com/openwrt/luci), веб-интерфейса OpenWrt. Основная схема тёмная. При этом тема опирается на штатные элементы LuCI, поэтому все страницы и приложения работают как обычно.

[English version](README.md)

![Ember для OpenWrt LuCI](docs/promo/hero-ru.png)

## Возможности

- Тёмная и светлая схемы. **Ember** следует настройке браузера, в шапке есть переключатель. **Ember Dark** и **Ember Light** всегда используют одну схему.
- Боковое меню со сворачиваемыми группами. На планшетах и телефонах оно становится выдвижной панелью.
- Адаптивная вёрстка:
  - на телефоне широкие таблицы превращаются в карточки, и страница не прокручивается вбок;
  - строки вкладок прокручиваются горизонтально;
  - кнопки «Сохранить и применить» всегда под рукой.
- Отдельно оформленная страница входа.
- Никаких зависимостей, кроме `luci-base`.

![Тёмная, светлая или автоматическая схема](docs/promo/schemes-ru.png)

![Одна тема для любого экрана](docs/promo/responsive-ru.png)

![Страница входа](docs/promo/login-ru.png)

## Совместимость

| OpenWrt | Формат пакета | Состояние |
|---|---|---|
| 25.12 | `apk` | Проверено |
| 24.10 | `ipk` | Собирается в CI, на устройстве пока не проверялось |

Пакет не зависит от архитектуры (`all`): один файл подходит для любого устройства.

## Установка

### Скрипт установки (рекомендуется)

Запустите на роутере по SSH. Скрипт сам определит apk или opkg, подключит фид с ключом и установит тему, а если она уже стоит, обновит до последней версии:

```sh
wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh
```

Параметры передаются после `sh -s --`:

```sh
wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh -s -- -t ember-dark   # сразу включить Ember Dark (или ember, ember-light)
wget -qO- https://b1ays.github.io/luci-theme-ember/install.sh | sh -s -- -r              # удалить тему, фид и ключ
```

### Из фида пакетов

Фид публикуется на GitHub Pages: <https://b1ays.github.io/luci-theme-ember/>.

OpenWrt 25.12 и новее (apk):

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

Когда фид подключён, обновления приходят через `apk upgrade` или `opkg upgrade`, а также через **Система → Программное обеспечение**.

### Из файла релиза

Скачайте пакет на странице [Releases](../../releases), скопируйте на роутер и установите:

```sh
scp -O luci-theme-ember-*.apk root@192.168.1.1:/tmp/
apk add --allow-untrusted /tmp/luci-theme-ember-*.apk        # 25.12
opkg install /tmp/luci-theme-ember_*_all.ipk                 # 24.10
```

### Сборка из исходников

Подключите репозиторий как фид в сборочной системе OpenWrt или в SDK:

```sh
echo "src-git ember https://github.com/B1ays/luci-theme-ember.git" >> feeds.conf
./scripts/feeds update ember luci
./scripts/feeds install luci-theme-ember
make package/luci-theme-ember/compile V=s
```

Или склонируйте его в `package/luci-theme-ember`.

## Использование

После первой установки Ember сразу становится активной темой. Сменить тему можно в **Система → Система → Язык и оформление**: выберите **Ember**, **Ember Dark** или **Ember Light**. Из консоли:

```sh
uci set luci.main.mediaurlbase=/luci-static/ember   # или ember-dark / ember-light
uci commit luci
```

Обновление сохраняет выбранную тему. После удаления пакета LuCI возвращается к Bootstrap.

## Структура репозитория

```
Makefile                      пакет OpenWrt (luci.mk)
install.sh                    скрипт установки, публикуется рядом с фидом
htdocs/luci-static/ember/     стили и логотип
htdocs/luci-static/resources/ скрипты меню и страницы входа
ucode/template/themes/ember/  шаблоны шапки, подвала и входа
root/etc/uci-defaults/        регистрация темы при первой установке
.github/workflows/build.yml   CI: сборка, фид, GitHub Pages, релизы
```

## CI и публикация

`.github/workflows/build.yml` собирает пакет в официальных контейнерах OpenWrt SDK ([openwrt/gh-action-sdk](https://github.com/openwrt/gh-action-sdk)):

- **каждый push и pull request**: собирает `apk` (25.12) и `ipk` (24.10) и сохраняет их как артефакты сборки;
- **тег `v*`** (например, `v1.1.3`; должен совпадать с `PKG_VERSION` в Makefile): подписывает индексы, публикует фид на GitHub Pages и прикладывает пакеты к релизу;
- **ручной запуск на `main`**: перевыкладывает фид.

Однократная настройка репозитория:

1. **Settings → Pages → Source: GitHub Actions.**
2. **Settings → Secrets and variables → Actions**, добавьте два секрета:
   - `APK_PRIVATE_KEY` — ключ ECDSA P-256 для индекса apk:
     ```sh
     openssl ecparam -name prime256v1 -genkey -noout -out apk-private-key.pem
     ```
   - `USIGN_PRIVATE_KEY` — ключ usign для индекса opkg. Создайте его на любом устройстве с OpenWrt или в SDK:
     ```sh
     usign -G -c "luci-theme-ember feed" -s usign-private-key -p usign-public-key.pub
     ```
   В каждый секрет вставьте файл целиком. Публичные ключи получаются из секретов и выкладываются рядом с фидом. Не теряйте ключи: после замены каждому пользователю придётся заново ставить публичный ключ.
3. Релиз: поднимите `PKG_VERSION` в Makefile, сделайте коммит, затем `git tag v<версия> && git push --tags`.

## Авторство и лицензия

- Шаблоны основаны на теме LuCI Bootstrap (© Steven Barth, David Menting, Jo-Philipp Wich).
- Лицензия: [Apache License 2.0](LICENSE).
