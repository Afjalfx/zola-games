# Zola Arcade — Instant HTML5 Gaming Portal

Zola ek **original, ultra-fast, zero-download** browser gaming portal starter hai — **Poki/CrazyGames ke CDN-first architecture** se inspired, lekin apni alag **midnight + warm coral/amber + mint** design identity ke saath.

## Included 5 Starter Games (100% Client-Side, Pure Canvas + Web Audio)

| Game | Category | Description |
| :--- | :--- | :--- |
| **PeakDrift** | Driving | Original Hill Climb–style physics rover climber (hills, flips, fuel, coins) |
| **ApexRush** | Racing | High-speed 4-lane highway car racer with near-miss combos & nitro |
| **SnapSwing** | Physics | One-tap neon grapple pendulum swing arcade |
| **TilePop** | Puzzle | Smooth number-merge puzzle (2048-style) with swipe & undo (`Z`) |
| **BotDuel** | 2-Player | Local bumper-sumo duel (Solo vs Zola AI or 2-Player on same keyboard) |

## Folder Architecture

```text
zola-games/
├── index.html          # Main SPA shell (Home + Play Stage)
├── styles.css          # Original Zola design system (responsive desktop & mobile)
├── _headers            # Cloudflare Pages edge cache + security headers
├── wrangler.toml       # Cloudflare Pages config
├── vercel.json         # Vercel deployment config
└── js/
    ├── catalog.js      # Game list & lazy-loaders (future: swap to R2/API JSON)
    ├── storage.js      # localStorage (scores, favorites, recent, mute)
    ├── audio.js        # Zero-dependency Web Audio SFX synthesizer
    ├── app.js          # Routing, search, filters, live animated thumbnails, stage
    └── games/          # Har game alag lazy-loaded ES module hai
        ├── peakdrift.js
        ├── apexrush.js
        ├── snapswing.js
        ├── tilepop.js
        └── botduel.js
```

## Local Run

ES Modules (`type="module"`) ke liye ek local static server zaroori hai:

```bash
cd zola-games
npx serve .
# ya:
python -m http.server 8080
```

## Free Hosting Deploy

- **Cloudflare Pages (Recommended — best free bandwidth):**  
  GitHub par push karke Cloudflare Pages se connect karo, build output directory `.` rakho.
- **Vercel:**  
  `vercel` run karo ya GitHub repo import karo (`vercel.json` included).

## Future Scaling Path (Free → Paid Without Rewrite)

1. **100–1,000+ Games:** Heavy game assets (`*.pk`, `.wasm`, images) **Cloudflare R2** (10 GB free, $0 egress) par upload karo aur `js/catalog.js` ko JSON API se load karo.
2. **User Accounts & Cloud Leaderboards:** `js/storage.js` ke functions (`getBestScore`, `saveBestScore`, `toggleFavorite`) ko **Supabase** ya **Firebase** se connect karo.
3. **Real-Time Multiplayer:** Node.js / Colyseus WebSocket server alag deploy karo (Railway / Render / Fly.io).
