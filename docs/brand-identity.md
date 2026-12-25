# UniPOS brand identity

**Your business. Your POS.**

The three-layer symbol represents adaptable setup, daily sales and reliable inventory/data management. It is reconstructed as precise rounded vector geometry from the approved Option 4 concept, not a crop of the generated concept sheet.

| Token | Hex | Use |
|---|---|---|
| Emerald | #064E3B | Primary logo, Forest primary buttons |
| Forest | #0A3D2F | Fixed dark brand canvas, dark Forest navigation |
| Mint | #22C58B | Upper layer, dark accent |
| Middle green | #087F5B | Middle layer, accessible light wordmark accent |
| Inverse middle | #54C8A2 | Soft mint middle layer on dark surfaces |
| Inverse bottom | #C5E8DA | Soft pale mint bottom layer on dark surfaces |
| Off-white | #F4F8F6 | Light brand canvas |
| White | #FFFFFF | Reverse wordmark and monochrome artwork |

## Assets
- assets/brand/symbol.svg: master vector mark, 100 × 100 viewBox, rounded paths.
- symbol-inverse.svg and symbol-monochrome.svg: matching geometry, color variants.
- symbol.png, symbol-inverse.png, symbol-monochrome.png: transparent 256px raster marks.
- icon.png: opaque 1024px square launcher artwork.
- adaptive-foreground.png and adaptive-monochrome.png: 1024px transparent safe-zone artwork; mark fits within a centered 56% canvas before inset.
- splash-light.png and splash-dark.png: 512px transparent marks for native splash configuration.

All variants use the same geometry. The wordmark is composed with native text in the shared UniPOSBrand component; it uses a darker green on light surfaces to preserve text contrast. Marketing material can use the SVG symbol and wordmark with matching typography. No new font or image package is required.

## Placement
Native launcher and splash, database preparation screen, onboarding header, wide sidebar fallback (uploaded business logo still takes priority), Settings About, README. Compact bottom navigation stays unmodified to preserve cashier space. All eight presets and saved custom palettes remain available; only the built-in Forest preset changes colors. No business logo files or saved theme settings are rewritten.

## Release validation
Run npm run check and verify light/dark setup, default Forest, non-Forest/custom themes, uploaded sidebar logo, native launcher masks and splash on an installed standalone build. Native icon and splash changes require rebuilding the APK. Source and generated asset checks do not establish physical-device rendering.

## Geometry and lockup refinement
- Master mark on 100 × 100 canvas: visible bounds x=8–92 and y=7–93. Equal-width layers, symmetric side margins, identical 12-unit stroke width and rounded caps/joins. Lower-edge centerlines are separated by 21 units, providing equal perpendicular clearance along both slopes. The top layer remains solid as in the approved concept.
- PNG variants use the same geometry; measured opposite raster margins match exactly at all exported sizes. Launcher artwork uses 72% canvas scale and adaptive foreground uses 56% scale; native launcher masks still require device validation.
- Compact and regular horizontal lockups use explicit line heights and a common left text axis; the loading screen uses a separate centered, stacked composition with tagline below. Native text remains accessible and scalable. Default surfaces no longer receive an unnecessary background plate; a fixed brand canvas is retained if custom surface colors fail contrast checks. Sidebar logo cell is shared between uploaded logo and platform fallback.
- Existing platform palette, user themes, native identifiers and data are unchanged. Visual checks performed on the generated standalone mark and launcher artwork only; actual native layout and Android splash behavior still need device checks.

## Theme-invariant spacing
All lockups reserve the same 8 dp clear space in both modes and on every supported surface. Contrast fallback changes only the background paint, never padding, alignment, typography or symbol size. Light and inverse master SVGs have identical geometry. Added a regression assertion covering both standard surfaces and forced contrast fallback. Native device rendering still requires validation.

## Approved final dark palette
The approved soft mint layers replace bright mint and white on the reverse mark, launcher and dark splash. Raster palette entries alone are updated; compressed image indices, alpha and dimensions remain unchanged. Wordmark contrast and light artwork remain unchanged.
