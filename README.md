# Imperial Chronologer — Warhammer 40,000 Canon Lore Timeline

An offline-ready, grimdark interactive chronological timeline of canon **Warhammer 40,000** lore creations across all mediums (Codices, Novels, Novellas, Short Stories including unpacked compilation entries, Audio Dramas, Comics / Graphic Novels, Animated Series, Animated Episodes, Animated Shorts, Movies, and Video Games) spanning **c. 60,000,000 BCE (The War in Heaven)** through **Era Indomitus (M42)**.

**Live Site (GitHub Pages):** https://boyko-karadzhov.github.io/imperial-chronologer/

## Features
- **Chronological Ordering**: Works are positioned by in-universe date rather than publication date (from the War in Heaven and Great Crusade through the Horus Heresy, Siege of Terra, Scouring, Inquisition, Sabbat Worlds, Fall of Cadia, and Era Indomitus).
- **Series Hover Highlighting**: Hovering or focusing on any node highlights every other entry in the same series with glowing Bézier connector arcs along the timeline spine and full-span minimap beacons.
- **Multi-Medium & Multi-Compilation Support (Schema v2.0.0)**: Works released in multiple mediums (such as Audio Dramas adapted into prose Short Stories) carry all applicable medium labels (`mediums: [...]`), works collected across multiple anthologies/omnibuses record every volume (`containedIn: [...]`), and works released both stand-alone and in a compiling book are explicitly distinguished via `standaloneRelease`.
- **Unpacked Compilations & Omnibuses**: Independent entries across 91 anthologies, audio collections, script collections, boxed sets, graphic novel omnibuses, and novel omnibuses (including all 16 *Horus Heresy* anthologies, limited HH anthologies, *Lupercal's War*, *Heirs of the Emperor*, *The Lords of Terra*, *Era of Ruin*, *The Shattered and the Soulless*, *Sabbat Worlds* / *Gaunt's Ghosts* omnibuses, *Eisenhorn* / *Ravenor* / *The Magos* / *Thorn and Talon*, *Ciaphas Cain* omnibuses & anthology, *Warhammer Crime*, *The Xenos Audio Collection*, *The Chaos Space Marines Audio Collection*, *The Traitor and the Alien*, *Night Lords*, *Ahriman*, *Fabius Bile*, *The Beast Arises*, *Lords of Blood*, *The Dark Coil*, *The Twice-Dead King*, *Vaults of Terra*, *Hammer and Bolter*, *The Tithes*, and *Secret Level*) receive their own chronological timeline nodes while preserving all parent compilation metadata.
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

