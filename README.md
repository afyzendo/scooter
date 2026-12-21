# Wiebe's Scooter

A top-down scooter game with a Dutch interface. Plain HTML/CSS/JS, no build step, made for phones (iPhone first) and desktop.

Ride to school, the bakery, the beach or the ice rink and dodge the traffic. Each level has 5 more cars and 3 more bicycles than the one before. After level 10 the routes repeat, busier every time.

- Three hearts per ride, and three stars per level: arrive, no crashes, half of the coins.
- Power-ups: turbo, helmet (absorbs one crash), coin magnet, extra heart.
- Police cars chase you: use the gas and weave through traffic until they give up. Getting caught costs a heart.
- Ramps jump over traffic. The horn makes cyclists and cars move aside.
- Coins buy other scooters in the garage.
- Progress is stored on the device (`localStorage`).
- Installable on the iPhone home screen (Share → **Add to Home Screen**) and playable offline.

## Controls

| Touch | Keyboard | Action |
|---|---|---|
| Swipe | ← → or A D | Steer |
| Gas | ↑ or W | Faster |
| Rem | ↓ or S | Brake |
| Horn button | Space | Horn |
| Pause button | P or Esc | Pause |
| Speaker button | M | Sound on/off |

## Files

- `levels.js`: levels, scenery themes, traffic numbers, scooters and prices
- `game.js`: rules, input, menus
- `draw.js`: everything on the canvas
- `audio.js`: synthesised sound and music

## Run locally

```bash
python3 -m http.server 8138
```

Then open http://localhost:8138. Add `#debug` to the address to get `debugGame` in the console, e.g. `debugGame.startLevel(9)`.

## Deploy to GitHub Pages

On GitHub: **Settings → Pages → Source: Deploy from a branch**, pick `main` and `/ (root)`. The game is then live at `https://<your-user>.github.io/scooter/`.
