# Hardware Setup Guide

## Minimum Setup (Event Demo)

| Item | Specification | Notes |
|------|--------------|-------|
| Barcode scanner | USB or Bluetooth, Code 128 | Any generic scanner works |
| Display device | Laptop or tablet | App runs in browser |
| Printed cards | A4 paper, color preferred | Print from `app/barcodes.html` |

## Recommended Setup (Conference Stand)

| Item | Specification |
|------|--------------|
| Barcode scanner | Honeywell Xenon 1900 or similar handheld |
| Display | 27"+ monitor or large tablet (iPad Pro) |
| Stand | Adjustable arm mount |
| Printed cards | Laminated A5 cards for patients, A6 for medications |

## Barcode Scanner Configuration

Most USB barcode scanners work out of the box as HID keyboard devices — they type the barcode value followed by Enter. No driver installation needed.

If using Bluetooth, pair with your device before the demo. Test with a simple text editor to confirm the scanner sends Enter after each scan.

## Demo Card Printing

1. Open `app/barcodes.html` in a browser
2. Click **Print this page**
3. Print on A4 paper (color recommended)
4. Cut along the dashed lines
5. Laminate for durability at multi-day events

## Bill of Materials

See [`bom.json`](bom.json) for a full component list with estimated costs.
