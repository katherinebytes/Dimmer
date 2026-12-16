# Dimmer

Click the half circle in the menu bar on the display you're using. Dimmer puts a black overlay on every other display. Click again to turn it off. You can still click through the overlays.

[Download for Mac](https://github.com/katherinebytes/Dimmer/releases/latest/download/Dimmer-macOS-Universal.zip) · [dimmer.k8i.xyz](https://dimmer.k8i.xyz/)

## Install

Unzip the download, move Dimmer to Applications and open it. Look in the menu bar. There's no Dock icon.

The universal build needs macOS 13 or later. It's ad hoc signed and hasn't been notarized by Apple. If macOS blocks it, read [Apple’s guide to opening downloaded apps](https://support.apple.com/en-us/102445). You can also build it locally from this repo.

## Controls

- Click to toggle dimming. Right-click for the slider, Run on Login and Quit.
- The slider goes from 10% to 95% and starts at 65%. Dimmer remembers the last setting.
- Hold Command, D and N together to clear the overlays. To use that shortcut in other apps, right-click Dimmer and choose Enable Cancel Shortcut to grant Accessibility access.
- The pointer hides after five seconds of mouse inactivity, even with dimming off. Move the mouse to bring it back.

The overlay leaves the display's hardware brightness alone. Pointer hiding uses private macOS APIs and can change with OS updates.

## Build

With Xcode or the Command Line Tools installed, run `./scripts/build.sh`. The app, universal ZIP and SHA-256 checksum go in `build/`.

Changes to the Swift source or build scripts on `main` publish a new GitHub release. GitHub Pages serves the site from `docs/`.

*AI-Assisted, Codex, GPT-6, macOS 27.2.1*
