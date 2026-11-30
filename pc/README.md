# Shadow Vale · PlayCanvas build

This folder is the PlayCanvas Engine (v2.24.3) version of Shadow Vale, built in stages next to the original three.js game in the repo root. The original stays live at the main link until this one catches up.

**Play:** https://a20978236-coder.github.io/shadow-vale/pc/

## Stage 1 (this build)

- The vale: splatted terrain with triplanar rock, wind-blown grass, 2,300 instanced trees, the lake, the town and its overlook, Duskhold Keep with its crystal beacon, floating isles, spires, ruins and the four shadow shrines.
- PlayCanvas rendering: cascaded sun shadows, environment lighting baked from the sky, height fog, bloom, colour grading and vignette, plus TAA and SSAO on capable phones. Quality steps down by itself if the frame rate drops.
- All three heroes (Ronin, Wizard, Umbral Amethyst Knight) with the same procedural animation, cloth springs, ragdolls and foot IK as the original.
- Movement: run, sprint, jump, double jump, glide and dive, grapple, vault, ledge climb, slopes, swimming in the lake, first or third person.
- Combat: free-flow combos, counters, dash and blink, stars and fireballs, ultimates, grunts, throwers, brutes and the Shōgun.
- Online co-op and PvP over PeerJS (its party codes are separate from the original game's).

## Still to port

Story mode and its chapters, the four portal realms and their bosses, enterable buildings and underwater swimming.

## Working on it

The game is plain ES modules with no build tools. `src/*.js` are concatenated in order into `game.js`, so they share one module scope:

```
./build.sh
```

`lib/playcanvas.min.mjs` is the engine, loaded through the import map in `index.html`. The hero models (`../*-data.js`) and textures (`../tex/`) are shared with the original game.
