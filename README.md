# IsaDex v1

Isaac's playful photo compendium for real-world finds: an explorer's scanner crossed with a sticker album.
A Wardstar Games app. Christmas test build.

**Flow:** take a picture → choose Pokémon Card / Warhammer Model / Rock (card protector, display box or
Petri dish animation) → "What did you find, Isaac?" → pretend scan → rarity wheel, arcade points counter and
condition meter → saved to the collection.

- Static files only, no build step. Serve the folder over HTTPS (GitHub Pages works).
- Everything is stored on the device in IndexedDB. No accounts, uploads, AI or network APIs.
- Results are fictional app stats chosen once when a find is saved.

Local run: `python3 -m http.server 8080` then open http://localhost:8080/ (the service worker needs HTTPS or localhost).

Files: `index.html`, `css/app.css`, `js/*.js` (app, db, image, sound, stats, icons, stage), `sw.js`,
`manifest.webmanifest`, `icons/` (180 Apple touch icon, 192/512 manifest icons, 1024 share image, SVG sources).
