# Lampa + TorrServe на Android TV — короткий гайд

Короткая версия инструкции: как поставить Lampa, TorrServe и плеер на Android TV, чтобы телевизор читал видео с ПК по локальной сети. Полная версия была в посте — здесь только то, что нужно делать по шагам.

> Только для контента, на который у тебя есть права. Торренты и чужие фильмы — ответственность владельца. Для проверки используй открытые фильмы Blender: Big Buck Bunny и Sintel.

## Что нужно

- Android TV или приставка (Xiaomi, TCL, Hisense, Sony, Skyworth, Philips). Samsung и LG не подходят — там другая система.
- ПК с Windows в той же Wi-Fi-сети. Если TorrServer будет на ПК, он должен быть включён.
- 15–20 минут и желание читать ошибки ADB.

## 0. Подготовка телевизора

1. Настройки → Об устройстве → 7 раз нажми на «Сборка».
2. Назад → Для разработчиков → включи «Отладка по USB». Если есть «Отладка по сети» — включи и её.
3. Запиши IP телевизора из настроек сети. ПК и ТВ должны быть в одной сети.

## 1. ADB с ПК

Скачай официальные Platform-Tools для Windows с developer.android.com/tools/releases/platform-tools, распакуй и открой PowerShell в этой папке.

```powershell
adb version
Test-NetConnection <TV_IP> -Port 5555
adb connect <TV_IP>:5555
adb devices
```

На телевизоре появится запрос — подтверди его и поставь галочку «всегда». В `adb devices` должно быть `device`, а не `unauthorized`.

Сохрани исходное состояние:

```powershell
adb shell getprop ro.build.version.release
adb shell getprop ro.product.cpu.abilist
adb shell cat /proc/meminfo
adb shell df -h /data
adb shell pm list packages -3
adb shell pm list packages -d
```

## 2. Что установить

Скачивай APK только со страниц официальных релизов:

- Lampa — github.com/lampa-app/LAMPA/releases
- TorrServe Client — github.com/YouROK/TorrServer/releases
- Плеер — github.com/anilbeesetti/NextPlayer/releases (вариант под `armeabi-v7a` или `arm64-v8a` из `ro.product.cpu.abilist`)

Установка по одному и проверка после каждого:

```powershell
adb install -r <Lampa.apk>
adb install -r <TorrServe_Client.apk>
adb install -r <Player.apk>
adb shell pm list packages -3
```

Если `INSTALL_FAILED_INSUFFICIENT_STORAGE` — проверь `/data`, удали только ненужные пользовательские приложения, не чисти данные наугад.

## 3. TorrServer: на ТВ или на ПК

**На ТВ** — если хватает памяти и места. В TorrServe Client: Updates → Update server from network, потом запусти сервер. Адрес для Lampa: `127.0.0.1:8090`.

**На ПК** — если ТВ слабый. Скачай `TorrServer-windows-amd64.exe`, создай папку `data` и запусти:

```powershell
$exe = "C:\Users\<ты>\AppData\Local\TorrServer\TorrServer.exe"
$data = "C:\Users\<ты>\AppData\Local\TorrServer\data"
& $exe --ip <PC_LAN_IP> --port 8090 --path $data
```

Проверь с ПК и с ТВ:

```powershell
Invoke-RestMethod http://<PC_LAN_IP>:8090/echo
Get-NetTCPConnection -LocalPort 8090 -State Listen
adb shell "printf 'GET /echo HTTP/1.0\r\n\r\n' | nc -w 3 <PC_LAN_IP> 8090"
```

`LocalAddress` должен быть адресом ПК в локальной сети, а не `0.0.0.0`. Порт 8090 не пробрасывай на роутере.

## 4. Lampa

Запусти Lampa:

```powershell
adb shell monkey -p <LAMPA_PACKAGE> 1
```

В Lampa: Настройки → TorrServer → адрес `127.0.0.1:8090` (если сервер на ТВ) или `<PC_LAN_IP>:8090` (если на ПК). Включи встроенный клиент и проверь индикатор соединения.

Для поиска раздач: Настройки → Парсер → «Использовать парсер: Да», тип «TorrServer». Названия пунктов зависят от версии Lampa.

## 5. Плеер и проверка

1. Открой разрешённый фильм (Big Buck Bunny или Sintel).
2. Убедись, что видео реально играет и перематывается, а не просто открылось окно плеера.
3. Если системный плеер не тянет поток — выбери Next Player.
4. После теста удали только свою тестовую запись из TorrServer.

Полезные команды:

```powershell
adb shell dumpsys media_session
adb logcat -d -t 500 -v brief
adb shell df -h /data
```

## 6. Лаунчер и откат (по желанию)

Если ТВ тормозит, можно поставить лёгкий лаунчер через CleanYourTV: github.com/Gathin23/cleanyourtv. Сначала ставится новый Home, только потом отключается старый — иначе кнопка Home откроет заводское меню.

Вернуть пакет:

```powershell
adb shell pm enable --user 0 <PACKAGE>
adb shell cmd package set-home-activity --user 0 <OLD_HOME_PACKAGE>
```

## Частые ошибки

| Симптом | Что проверить |
|---|---|
| `adb connect` не проходит | IP, порт 5555, включена отладка, подтверждение на ТВ |
| Lampa не видит сервер | `/echo` с ТВ, адрес и порт, брандмауэр Windows, профиль сети Private |
| Сервер на ТВ падает | Свободная ОЗУ и место, `logcat`; перенеси сервер на ПК |
| Поток не играет | Кодек, выбор плеера, `logcat` |
| После перезагрузки сервера нет | ПК выключен/спит, автозапуск, IP изменился |

## Важно

- Открытая отладка по сети — дырка в домашней сети. После настройки выключи её и перезагрузи телевизор.
- Не отключай системные пакеты наугад: сохраняй команду возврата для каждого.
- Кириллица в пути иногда ломает сборку лаунчера — папку лучше называть латиницей, например `C:\tv`.
