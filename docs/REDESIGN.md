# Art direction — The Fogwood Apothecary

Reference study (visual principles, not imported artwork):

- [Eastward press kit](https://eastwardgame.com/media/) — a layered pixel-art world with recognizable object silhouettes, rich surface detail and warm, local lights in a cool environment.
- [Moonlighter](https://store.steampowered.com/app/606150/Moonlighter/) — readable shop floor, item slots, shopkeeper/customer feedback, clear separation between trade prices and narrative dialogue.
- [Potion Craft](https://store.steampowered.com/app/1210320/Potion_Craft_Alchemist_Simulator/) — tangible alchemy tools, readable ingredient choices, notebook-like recipe surfaces.
- [Wytchwood](https://whitethorngames.com/wytchwood) — folkloric, botanical dark-fantasy atmosphere with aged paper, herbs, and warm interiors.
- [Stardew Valley mobile controls](https://stardewvalleywiki.com/Mobile_Controls) — tap-to-move/interact alongside thumb controls, adjustable controls and left-handed option.

## Design contract

- Original pixel-drawn textures and portraits, aligned to the native 640×360 scene and existing collision anchors. Cool charcoal and moss shadows, aged copper and honey light, readable material/color silhouettes.
- Pixel-cut panels, tool slots, brass edges, selected moss states, parchment pages and high-contrast type. Use the locally bundled Pixelify Sans (OFL-1.1) for display text and ordinary readable system type for longer instructions. No external runtime fonts or graphics.
- Keep phone-landscape touch interaction thumb-reachable: controls in small corner zones, direct scene taps elsewhere, a distinct action button, visible destination, larger status text and concise controls. Honor safe areas, orientation, focus and dialogs. Desktop keyboard and mouse remain supported.
- Preserve simulation, inventory, economy and saves. This is a visual and input update, not a balance/content reset. Keep hit regions separate from sprite silhouettes.
