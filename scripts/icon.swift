import AppKit

// Use the same half-lit circle as the menu bar button.
let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
for size in [16, 32, 128, 256, 512] {
    for scale in 1...2 {
        let pixels = size * scale
        let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
                                     bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
                                     isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0,
                                     bitsPerPixel: 0)!
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: image)
        let context = NSGraphicsContext.current!.cgContext
        let unit = CGFloat(pixels) / 1024
        context.scaleBy(x: unit, y: unit)
        let tile = NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824),
                                xRadius: 190, yRadius: 190)
        context.saveGState()
        context.setShadow(offset: CGSize(width: 0, height: -12 * unit), blur: 20 * unit,
                          color: NSColor.black.withAlphaComponent(0.28).cgColor)
        NSColor.black.setFill()
        tile.fill()
        context.restoreGState()
        NSGradient(starting: NSColor(srgbRed: 0.49, green: 0.15, blue: 0.21, alpha: 1),
                   ending: NSColor(srgbRed: 0.15, green: 0.06, blue: 0.13, alpha: 1))!
            .draw(in: tile, angle: -90)
        let circle = NSBezierPath(ovalIn: NSRect(x: 250, y: 250, width: 524, height: 524))
        let ivory = NSColor(srgbRed: 1, green: 0.91, blue: 0.79, alpha: 1)
        ivory.setStroke()
        circle.lineWidth = 44
        circle.stroke()
        circle.addClip()
        ivory.setFill()
        NSRect(x: 220, y: 220, width: 292, height: 584).fill()
        NSColor(srgbRed: 0.18, green: 0.065, blue: 0.13, alpha: 1).setFill()
        NSRect(x: 512, y: 220, width: 290, height: 584).fill()
        NSGraphicsContext.current = nil
        let suffix = scale == 2 ? "@2x" : ""
        let name = "icon_\(size)x\(size)\(suffix).png"
        try image.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(name))
    }
}
