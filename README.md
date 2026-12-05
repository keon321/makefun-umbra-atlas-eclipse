# Umbra Atlas · The Last Light

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/keon321/makefun-umbra-atlas-eclipse/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/keon321/makefun-umbra-atlas-eclipse/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot a survey ship through a collapsing star system. Planetary shadows protect the ship from flares, and each finding gives you a reason to change course. Bring at least three findings back to Haven Gate before Helios collapses.

## Fly

Open `game/index.html` in Chrome. The game runs offline from its own files.

- Choose an expedition contract before launch. Pathfinder is the standard flight, Emergency Courier begins with less fuel and hull and a shorter deadline, and Deep Archivist challenges you to recover both rover samples and at least five findings. Any safe extraction with three findings still completes the flight; the contract's extra objective determines the additional distinction. Personal bests are stored locally when browser storage is available. Pathfinder includes contextual flight assistance.
- Click a planet or choose it in the destination selector to plot a course. Use **WASD** or the arrow keys for manual thrust and **Space** to brake. The route computer simulates the current guidance controller on an isolated flight state to estimate arrival, fuel use and hull loss, plus an immediate return leg. These are forecasts without future manual inputs or survey rewards, not guarantees.
- Press **Q** for the perspective pilot camera, with a real chase view of the Peregrine and a clickable system chart. In this view **W/S** approach or retreat relative to the selected target and **A/D** strafe. **V** returns to the system chart or toggles its close-up camera.
- Slow down within survey range. **F** sweeps for a quick finding, **C** extracts a core for more science and a deeper reward. Each site can be surveyed once. Compare survey options for the action's science, propellant, duration and resulting ability; rover driving cost and duration depend on your path.
- Press **T** to open or close the expedition atlas. Filter recovered discoveries and open leads, review their actual rewards and plot accessible destinations. The atlas never reveals an undiscovered observatory or pauses the expedition clock.
- At Boreal or Ashen Crown, press **L** to deploy the rover. Drive with **WASD** or the arrow keys. Use **F** at the marked location to scan, collect and return the sample. The ice shelf has a thin-ice hazard; the ruins require bearings from any two distinct signal towers before the hidden beacon is revealed.
- Surface operations spend the same propellant, hull and evacuation time as flight. Leave enough fuel for ascent. Emergency ascent discards the sample and costs hull integrity.
- When the instruments detect an unknown transmission, slow down and press **R** to record a bearing (3% propellant, 2.3 seconds). Move to a sufficiently separated position and record another bearing at a different angle. The hidden Wraith Observatory becomes a real destination. Recover its core and choose either a 28% fuel reserve or a 22-second time extension, once only.
- After surveying Vesper, Anvil Station or Last Archive, press **Y** when a local transmission is available. Preserve a final message or salvage resources; the alternatives have explicit fuel or hull costs and science, repair, propellant or time rewards. Each site permits one decision, while narrative variations depend on the expedition's discovery time. Encounters are optional and never count as extra site discoveries.
- Core Echo Relay to unlock a one-time return jump with **J**. At Haven Gate, press **E** to deliver at least three findings.
- The radiation instrument estimates the next front's arrival at your current range and identifies planetary shelter. The projected plasma front and warning colors follow the live simulation.
- **Esc** pauses or resumes the flight. Optional audio synthesizes engine thrust, scans, flare alerts and discoveries after you enable it.

For a short route, sweep Boreal, core Vesper and Anvil Station, then return to Haven. For a deeper expedition, land on Boreal to obtain the propellant recycler, core Vesper, triangulate the archive beacon on Ashen Crown, visit the Last Archive and use Echo Relay to return. For a signal expedition, listen from Vesper and Anvil Station, then follow the revealed coordinates to Wraith Observatory before returning to Haven. The countdown and flares remain active during every operation.

## Build the competition output

Use Node.js 22.18 or later and choose a separate output directory, for example:

```powershell
$env:MAKEFUN_OUTPUT_DIR = 'out'
node main.ts
```

`expedition.js` runs the flight and survey rules; `signal-search.js` handles passive signals, separated bearings and relic choices; `surface-mission.js` and `surface-renderer.js` handle rover objectives and procedural terrain; `star-chart.js` renders the system and close flight camera; `pilot-view.js` projects the live simulation through a perspective chase camera; `flight-effects.js` handles the radiation forecast, projected plasma and synthesized audio; `celestial-art.js` provides shared procedural materials; `atlas-planner.js` runs isolated guidance forecasts and presents site records and survey choices; `challenges.js` defines expedition contracts, contextual help and local personal records; `encounters.js` handles optional local narrative decisions and their actual resource effects; `console.js` handles input and interface state. The planets, terrain, craft and sounds are generated by the game's code.

[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
