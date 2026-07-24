# Application Icons — Instructions

Place your icon files in this directory before running the Electron build.

## Required files

| File | Platform | Size |
|------|----------|------|
| `icon.ico` | Windows | 256×256 px minimum (multi-size ICO recommended) |
| `icon.icns` | macOS | 512×512 px minimum |
| `icon.png` | Linux | 512×512 px PNG |

## How to generate icons from a single PNG

### Option A — Online tools (easiest)
1. Start with a **512×512 PNG** image
2. Convert to `.ico`: https://convertico.com or https://icoconvert.com
3. Convert to `.icns`: https://cloudconvert.com/png-to-icns
4. Place the output files here

### Option B — Command line (ImageMagick, Linux/macOS)
```bash
# Install ImageMagick
brew install imagemagick       # macOS
sudo apt install imagemagick   # Linux

# Generate icon.ico (multi-size)
convert icon.png -define icon:auto-resize=256,128,64,48,32,16 icon.ico

# Generate icon.icns (macOS)
mkdir icon.iconset
for size in 16 32 64 128 256 512; do
  convert icon.png -resize ${size}x${size} icon.iconset/icon_${size}x${size}.png
done
iconutil -c icns icon.iconset -o icon.icns
rm -rf icon.iconset
```

### Option C — electron-icon-builder (npm)
```bash
npx electron-icon-builder --input=icon.png --output=./
```
This generates all three formats automatically.

## Temporary placeholder

If no icon files are present, electron-builder will use the default Electron icon.
The build will still succeed — you can add a custom icon later.

## Design guidelines
- Use a **transparent background** PNG
- Keep the design **simple and recognisable at 16×16 px**
- Recommended: accounting/ledger motif (e.g. a balance scale or ledger book)
