# London Run

A free-roam 3D browser game. You start in a cell in HMP Blackgate, break out and take the city.

## Play

```
npm install
npm run build
```

Then open `dist/index.html`. It is one file with everything inside, so it also works when you send it to someone.

| Key | Does |
| --- | --- |
| W A S D, mouse | Move or drive, look |
| E | Use, buy, or hold to rob |
| F | Get in or out of a vehicle |
| Click | Fire, swing or spray |
| 1 to 7, Q | Choose a weapon. 7 is spray paint |
| C | Change spray colour |
| Shift, Space | Sprint, jump or handbrake |
| R, H, M, Esc | Reload, heal, map, pause |

Phones and tablets get on-screen controls. The game saves in the browser.

## Code

- `src/world.js`: the map, shops, prison and everything you can pick up
- `src/catalog.js`: prices, weapons, vehicles and shop stock
- `src/sim.js`: the rules, with no drawing, so tests can play it
- `src/render.js`, `src/models.js`: what you see
- `src/ui.js`, `src/main.js`, `src/audio.js`: screen, controls, sound

## Test

- `npm test`: a coded player breaks out, visits the shops, buys the stock, robs the bank and drives every vehicle
- `npm run test:browser`: plays the built game in Chromium (`npx playwright install chromium` first)

All names, models and sounds are original.
