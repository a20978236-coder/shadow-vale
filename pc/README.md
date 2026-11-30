# Shadow Vale · PlayCanvas build

This folder is the PlayCanvas Engine (v2.24.3) version of Shadow Vale, built in stages next to the original three.js game in the repo root. The original stays live at the main link until this one catches up.

**Play:** https://a20978236-coder.github.io/shadow-vale/pc/

## Stage 1

- The vale: splatted terrain with triplanar rock, wind-blown grass, 2,300 instanced trees, the lake, the town and its overlook, Duskhold Keep with its crystal beacon, floating isles, spires, ruins and the four shadow shrines.
- PlayCanvas rendering: cascaded sun shadows, environment lighting baked from the sky, height fog, bloom, colour grading and vignette, plus TAA and SSAO on capable phones. Quality steps down by itself if the frame rate drops.
- All three heroes (Ronin, Wizard, Umbral Amethyst Knight) with the same procedural animation, cloth springs, ragdolls and foot IK as the original.
- Movement: run, sprint, jump, double jump, glide and dive, grapple, vault, ledge climb, slopes, swimming in the lake, first or third person.
- Combat: free-flow combos, counters, dash and blink, stars and fireballs, ultimates, grunts, throwers, brutes and the Shōgun.
- Online co-op and PvP over PeerJS (its party codes are separate from the original game's).

## Still to p## Stage 2 (this build)

- The stone circle west of town: four gates, each opening onto its own world with its own sky, fog, light, ground, trees and weather.
  - **Emberfall**: a lava sea, obsidian spires and the Forge of Cinders.
  - **Frostveil**: a frozen lake you can walk on, crystal clusters, watchtowers, snow and an aurora.
  - **Skyreach**: floating isles over a cloud sea, joined by grapple stones.
  - **The Drowned Deep**: kelp forests, coral, fish, jellyfish and a sunken temple. You swim underwater here.
- Three relics to find in each realm, and a violet gate home.
- A trial in every realm, ending in a boss fight against an elite guardian:
  - quench the lava vents, then fight Gorrath while the forge floods with lava;
  - free the frozen sentinels, hold the watchtower, then storm the ice castle and face Yukime in her throne hall;
  - race the wind rings, push Raigō off his isle, dive after him and slide through the buildings he throws;
  - gather the moon pearls, open the temple gate, then ride the whirlpool down to fight Umibōzu in the trench.
- Co-op works in the realms too: allies see each other only in the same world, and trial and relic progress is shared.

## Still to port

Story mode and its chapters, and enterable buildings.

 it

The game is plain ES modules with no build tools. `src/*.js` are concatenated in order into `game.js`, so they share one module scope:

```
./build.sh
```

`lib/playcanvas.min.mjs` is the engine, loaded through the import map in `index.html`. The hero models (`../*-data.js`) and textures (`../tex/`) are shared with the original game.
