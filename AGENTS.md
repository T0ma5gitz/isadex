# IsaDex — notes for agents

IsaDex is a standalone, buildless static web app (Wardstar Games). It is its own project with its own
deployment URL, manifest scope and on-device save data.

Rules
- Keep it independent: do not merge it into a shared portal, and never touch the GTA: Irthlingborough projects.
- No accounts, no paid services, no analytics, no third-party requests (fonts, CDNs, APIs). No AI or image recognition.
- Photos and finds stay on the device (IndexedDB). Never upload photos or location data.
- The scan is visual theatre only. Rarity, points and condition are rolled once at save time and never re-rolled.
- Store photos as ArrayBuffers (`{buf, type}`), not Blobs: WebKit refuses Blobs in IndexedDB in some modes.
- Keep paths relative (`./`) so the app works under any sub-path (e.g. GitHub Pages project sites).
- Plain ES modules, no bundler. Bump `CACHE` in `sw.js` whenever shipped files change.
- Respect reduced motion (`html.rm`), keep the splash to cold launches only, keep large touch targets.
- Discovery Points are lifetime points (meta `xp`): add a find's points once, when it is first revealed; never subtract.
- Stickers count revealed finds only. Earned stickers (meta `earned`, keys like `card:2` or `owl`) are never removed.
