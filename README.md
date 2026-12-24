# Imperial Chronologer — Warhammer 40,000 Canon Lore Timeline

An offline-ready, grimdark interactive chronological timeline of canon **Warhammer 40,000** lore creations across all mediums (Codices, Novels, Novellas, Short Stories including unpacked compilation entries, Audio Dramas, Comics / Graphic Novels, Animated Series, Animated Episodes, Animated Shorts, Movies, and Video Games) spanning **c. 60,000,000 BCE (The War in Heaven)** through **Era Indomitus (M42)**.

**Live Site (GitHub Pages):** https://boyko-karadzhov.github.io/imperial-chronologer/

## Features
- **Chronological Ordering**: Works are positioned by in-universe date rather than publication date (from the War in Heaven and Great Crusade through the Horus Heresy, Siege of Terra, Scouring, Inquisition, Sabbat Worlds, Fall of Cadia, and Era Indomitus).
- **Series Hover Highlighting**: Hovering or focusing on any node highlights every other entry in the same series with glowing Bézier connector arcs along the timeline spine and full-span minimap beacons.
- **Unpacked Compilations**: Independent stories from all 16 *Horus Heresy* anthologies, all 4 *Primarchs* anthologies (*Sons of the Emperor*, *The Lords of Terra*, *Scions of the Emperor*, *Blood of the Emperor*), *Era of Ruin*, all 3 *Sabbat Worlds* anthologies (*Sabbat Worlds*, *Sabbat Crusade*, *Sabbat War*), all 5 *Warhammer Crime* anthologies (*No Good Men*, *Broken City*, *Sanction & Sin*, *The Vorbis Conspiracy*, *Once a Killer*), *The Magos*, *Let the Galaxy Burn*, *Hammer and Bolter*, *The Tithes*, and *Secret Level* receive their own chronological timeline nodes while preserving their parent compilation metadata.
- **100% Local Offline Support**: Open `index.html` directly via `file://` without a local web server, or edit `wh40k-lore.json` and load it directly in the UI via **Load JSON**.

## Updating the Archive
1. Edit `wh40k-lore.json` (or `scripts/build-data.mjs` and run `node scripts/build-data.mjs`).
2. Sync the offline `file://` mirror locally with:
   ```bash
   node scripts/sync-data.mjs
   ```
3. Push to `main` — GitHub Actions automatically validates/syncs the data and deploys the static site to GitHub Pages.

## Disclaimer & Copyright Notice
This repository and website are an **unofficial, non-commercial fan project** created strictly for informational and bibliographic reference. It is not affiliated with, endorsed by, sponsored by, or associated with **Games Workshop Group PLC**, **Black Library**, or any of their licensors or partners.

*Warhammer*, *Warhammer 40,000*, *40K*, *The Horus Heresy*, *Black Library*, *Citadel*, *Dawn of War*, *Space Marine*, and all associated logos, titles, characters, factions, and marks are either ®, TM, and/or © Games Workshop Limited, variably registered around the world, or the property of their respective copyright holders. No copyrighted prose, artwork, or full-text content is reproduced here.

