# Art direction — The Fogwood Apothecary

Reference study (visual principles, not imported artwork):

- [Eastward press kit](https://eastwardgame.com/media/) — a layered pixel-art world with recognizable object silhouettes, rich surface detail and warm, local lights in a cool environment.
- [Moonlighter](https://store.steampowered.com/app/606150/Moonlighter/) — readable shop floor, item slots, shopkeeper/customer feedback, clear separation between trade prices and narrative dialogue.
- [Potion Craft](https://store.steampowered.com/app/1210320/Potion_Craft_Alchemist_Simulator/) — tangible alchemy tools, readable ingredient choices, notebook-like recipe surfaces.
- [Wytchwood](https://whitethorngames.com/wytchwood) — folkloric, botanical dark-fantasy atmosphere with aged paper, herbs, and warm interiors.
- [Stardew Valley mobile controls](https://stardewvalleywiki.com/Mobile_Controls) — tap-to-move/interact alongside thumb controls, adjustable controls and left-handed option.

## Design contract

- Original pixel-drawn textures and portraits, aligned to the native 640×360 scene and existing collision anchors. Cool charcoal and moss shadows, aged copper and honey light, readable material/color silhouettes.
- Pixel-cut panels, tool slots, brass edges, selected moss states, parchment pages and high-contrast type. Use the locally bundled Press Start 2P (OFL-1.1) for display text and ordinary readable system type for longer instructions. No external runtime fonts or graphics.
- Keep phone-landscape touch interaction thumb-reachable: controls in small corner zones, direct scene taps elsewhere, a distinct action button, visible destination, larger status text and concise controls. Honor safe areas, orientation, focus and dialogs. Desktop keyboard and mouse remain supported.
- Preserve simulation, inventory, economy and saves. This is a visual and input update, not a balance/content reset. Keep hit regions separate from sprite silhouettes.

## Detail pass (second visual iteration)

- A separate original pixel-art title illustration of the cottage at the edge of a forest, with a saved-session continuation card. All world graphics are still drawn on integer grids; no external art assets were copied.
- Authored short boards, joinery, worn masonry, inlaid rugs, wall objects, asymmetrical shelves, engraved iron, botanicals and differentiated upgrades. Players and five guests have individualized directional frames, breathing, blinking, walking and gestures.
- Through-window day/night/weather is drawn to the glass panes, with sparse moving dust, fire and cauldron particles. Visual layers are bounded, use 24 fps cosmetic updates, and are separate from physical obstacles and alchemy simulation.
- Direct taps prefer the visible foreground sprite; fuzzy finger padding is limited and never takes priority over an exact hit. The desk opens the grimoire as advertised; the cauldron, chest, display, bed and entrance have distinct correct panels. Walking and focus cues remain separate from collisions.
- The alchemy UI emphasizes readable reaction information and distinguishable tools/ingredients, with a detailed laboratory image, inventory descriptions, ledger and character dialogue. No calculated quality, probabilities, balance, recipes or save schema were changed.
