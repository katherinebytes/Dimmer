import AppKit
import ServiceManagement
import ApplicationServices

@_silgen_name("_CGSDefaultConnection") private func defaultConnection() -> Int32
@_silgen_name("CGSSetConnectionProperty") private func setConnectionProperty(_ connection: Int32, _ target: Int32, _ key: CFString, _ value: CFTypeRef) -> CGError
@_silgen_name("CGCursorIsVisible") private func cursorIsVisible() -> Int32

final class Overlay: NSWindow {
    init(screen: NSScreen, opacity: CGFloat) {
        super.init(contentRect: screen.frame, styleMask: .borderless, backing: .buffered, defer: false)
        isReleasedWhenClosed = false
        isOpaque = false
        backgroundColor = NSColor.black.withAlphaComponent(opacity)
        level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.screenSaverWindow)) - 1)
        ignoresMouseEvents = true
        collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
        hasShadow = false
        orderFrontRegardless()
    }
    override var canBecomeKey: Bool { false }
}

final class App: NSObject, NSApplicationDelegate, NSMenuDelegate {
    let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    var overlays: [CGDirectDisplayID: Overlay] = [:]
    var active = false
    var exemptID: CGDirectDisplayID?
    var monitor: Any?
    var localMonitor: Any?
    var cursorTimer: Timer?
    var cursorHideCount = 0
    var opacity: Double { didSet { UserDefaults.standard.set(opacity, forKey: "opacity"); updateOpacity() } }
    override init() {
        let saved = UserDefaults.standard.object(forKey: "opacity") as? Double
        opacity = saved ?? 0.65
        super.init()
    }
    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let button = status.button else { return }
        button.image = NSImage(systemSymbolName: "circle.lefthalf.filled", accessibilityDescription: "Dimmer")
        button.image?.isTemplate = true
        button.target = self
        button.action = #selector(clicked(_:))
        button.sendAction(on: [.leftMouseUp, .rightMouseUp])
        NotificationCenter.default.addObserver(self, selector: #selector(screensChanged), name: NSApplication.didChangeScreenParametersNotification, object: nil)
        monitor = NSEvent.addGlobalMonitorForEvents(matching: .keyDown) { [weak self] event in self?.checkShortcut(event) }
        localMonitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in self?.checkShortcut(event); return event }
        let connection = defaultConnection()
        let result = setConnectionProperty(connection, connection, "SetsCursorInBackground" as CFString, kCFBooleanTrue)
        if result != .success { NSLog("Dimmer: background cursor control failed: %d", result.rawValue) }
        let timer = Timer(timeInterval: 0.25, repeats: true) { [weak self] _ in self?.updateCursor() }
        RunLoop.main.add(timer, forMode: .common)
        cursorTimer = timer
    }
    func updateCursor() {
        let events: [CGEventType] = [.mouseMoved, .leftMouseDown, .leftMouseUp, .rightMouseDown, .rightMouseUp, .otherMouseDown, .otherMouseUp, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged, .scrollWheel]
        let idle = events.map { CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: $0) }.min() ?? 0
        if idle >= 5 {
            if cursorIsVisible() != 0, CGDisplayHideCursor(CGMainDisplayID()) == .success {
                cursorHideCount += 1
            }
        } else {
            restoreCursor()
        }
    }
    func restoreCursor() {
        while cursorHideCount > 0 {
            CGDisplayShowCursor(CGMainDisplayID())
            cursorHideCount -= 1
        }
    }
    func applicationWillTerminate(_ notification: Notification) {
        cursorTimer?.invalidate()
        restoreCursor()
    }
    @objc func clicked(_ sender: NSStatusBarButton) {
        if NSApp.currentEvent?.type == .rightMouseUp { showMenu(); return }
        if active { undim(); return }
        guard let screen = sender.window?.screen ?? NSScreen.screens.first(where: { $0.frame.contains(NSEvent.mouseLocation) }), let id = displayID(screen) else { return }
        exemptID = id
        active = true
        rebuild()
        status.button?.image = NSImage(systemSymbolName: "circle.inset.filled", accessibilityDescription: "Dimmer active")
    }
    func displayID(_ screen: NSScreen) -> CGDirectDisplayID? { (screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value }
    func rebuild() {
        guard active else { return }
        let screens = NSScreen.screens
        guard screens.contains(where: { displayID($0) == exemptID }) else { undim(); return }
        let wanted = Dictionary(uniqueKeysWithValues: screens.compactMap { screen -> (CGDirectDisplayID, NSScreen)? in
            guard let id = displayID(screen), id != exemptID else { return nil }
            return (id, screen)
        })
        for id in Array(overlays.keys) where wanted[id] == nil {
            overlays.removeValue(forKey: id)?.close()
        }
        for (id, screen) in wanted {
            if let overlay = overlays[id] {
                if overlay.frame != screen.frame { overlay.setFrame(screen.frame, display: true) }
            } else {
                overlays[id] = Overlay(screen: screen, opacity: opacity)
            }
        }
    }
    func updateOpacity() { overlays.values.forEach { $0.backgroundColor = NSColor.black.withAlphaComponent(opacity) } }
    func undim() {
        active = false; exemptID = nil
        overlays.values.forEach { $0.close() }; overlays.removeAll()
        status.button?.image = NSImage(systemSymbolName: "circle.lefthalf.filled", accessibilityDescription: "Dimmer")
    }
    @objc func screensChanged() { rebuild() }
    func checkShortcut(_ event: NSEvent) {
        guard active, event.modifierFlags.contains(.command),
              ((event.keyCode == 45 && CGEventSource.keyState(.combinedSessionState, key: 2)) ||
               (event.keyCode == 2 && CGEventSource.keyState(.combinedSessionState, key: 45))) else { return }
        DispatchQueue.main.async { self.undim() }
    }
    func showMenu() {
        let menu = NSMenu()
        let label = NSMenuItem(title: "Dimming: \(Int(opacity * 100))%", action: nil, keyEquivalent: "")
        menu.addItem(label)
        let slider = NSSlider(value: opacity, minValue: 0.1, maxValue: 0.95, target: self, action: #selector(sliderChanged(_:)))
        slider.frame = NSRect(x: 12, y: 2, width: 190, height: 24)
        let container = NSView(frame: NSRect(x: 0, y: 0, width: 214, height: 28)); container.addSubview(slider)
        let sliderItem = NSMenuItem(); sliderItem.view = container; menu.addItem(sliderItem)
        menu.addItem(.separator())
        let login = NSMenuItem(title: "Run on Login", action: #selector(toggleLogin), keyEquivalent: ""); login.target = self
        login.state = SMAppService.mainApp.status == .enabled ? .on : .off; menu.addItem(login)
        let shortcut = NSMenuItem(title: "Cancel: hold ⌘ + D + N", action: nil, keyEquivalent: ""); menu.addItem(shortcut)
        if !AXIsProcessTrusted() {
            let permissions = NSMenuItem(title: "Enable Cancel Shortcut…", action: #selector(enableShortcut), keyEquivalent: ""); permissions.target = self; menu.addItem(permissions)
        }
        menu.addItem(.separator())
        let quit = NSMenuItem(title: "Quit Dimmer", action: #selector(quit), keyEquivalent: "q"); quit.target = self; menu.addItem(quit)
        status.menu = menu; status.button?.performClick(nil); status.menu = nil
    }
    @objc func sliderChanged(_ sender: NSSlider) {
        opacity = sender.doubleValue
        sender.superview?.enclosingMenuItem?.menu?.items.first?.title = "Dimming: \(Int(opacity * 100))%"
    }
    @objc func toggleLogin() {
        do {
            if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() }
            else { try SMAppService.mainApp.register() }
        } catch { let alert = NSAlert(error: error); alert.runModal() }
    }
    @objc func enableShortcut() {
        let options = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
        AXIsProcessTrustedWithOptions(options)
    }
    @objc func quit() { NSApp.terminate(nil) }
}
let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
