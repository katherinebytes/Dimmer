#!/bin/zsh
set -euo pipefail
cd "${0:A:h:h}"
mkdir -p build
work=$(mktemp -d "${TMPDIR:-/tmp}/dimmer.XXXXXX")
APP="$work/Dimmer.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$work/Dimmer.iconset"
xcrun --sdk macosx swift scripts/icon.swift "$work/Dimmer.iconset"
iconutil -c icns "$work/Dimmer.iconset" -o "$APP/Contents/Resources/Dimmer.icns"
for arch in arm64 x86_64; do
    xcrun --sdk macosx swiftc -O -target "${arch}-apple-macosx13.0" Sources/main.swift \
        -o "$work/$arch" -framework AppKit -framework ServiceManagement -framework ApplicationServices
done
xcrun lipo -create "$work/arm64" "$work/x86_64" -output "$APP/Contents/MacOS/Dimmer"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Dimmer</string>
<key>CFBundleDisplayName</key><string>Dimmer</string>
<key>CFBundleIdentifier</key><string>xyz.k8i.dimmer</string>
<key>CFBundleIconFile</key><string>Dimmer</string>
<key>CFBundleExecutable</key><string>Dimmer</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>LSUIElement</key><true/>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
plutil -lint "$APP/Contents/Info.plist"
codesign --force --sign - "$APP"
codesign --verify --deep --strict "$APP"
arches=$(xcrun lipo -archs "$APP/Contents/MacOS/Dimmer")
for arch in arm64 x86_64; do
    [[ " $arches " == *" $arch "* ]] || { echo "Missing $arch" >&2; exit 1; }
done
ditto -c -k --keepParent --norsrc "$APP" "$work/Dimmer-macOS-Universal.zip"
ditto -x -k "$work/Dimmer-macOS-Universal.zip" "$work/check"
codesign --verify --deep --strict "$work/check/Dimmer.app"
if [[ -e build/Dimmer.app ]]; then mv build/Dimmer.app "$work/previous.app"; fi
mv "$APP" build/Dimmer.app
mv "$work/Dimmer-macOS-Universal.zip" build/
(cd build && shasum -a 256 Dimmer-macOS-Universal.zip > SHA256SUMS)
echo "Built build/Dimmer.app and build/Dimmer-macOS-Universal.zip"
