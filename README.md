# Death Party

Multiplayer 3D back-alley death games where survival is optional (2 to 5 players). Node + WebSockets + three.js (bundled in public/vendor), no build step.

No friends online? Pick "Play alone with bots" on the start screen, or use Add bot / Remove bot in the lobby (the host can add bots up to the 5-player cap).

Nine games, shuffled each match: Press Panic, Shredder Belt, Spin Cycle, Hot Barrel, Sniper Alley, Dead Ground, Chug Off, Sort-O-Matic, Last Bulb.
Last Bulb: twelve bare bulbs over the alley. The doomed ones flicker, then the lights go out; anyone not standing in a pool under a surviving bulb is taken by something in the dark. Fewer bulbs survive each blackout. SPACE shoves.
Chug Off: mash SPACE to chug a beer; the winner gets a bottle smashed over their head by everyone else (and dies).
Dead Ground: a minefield with a sonar ping every 2s and a shredder tractor creeping east. One hit (mine, blast next to you, or tractor) takes your legs and you crawl; two kills you.
Sniper Alley: one player is a first-person sniper in a nest over the exit door (mouse to look, click to shoot, right-click or Z to scope; the rifle is locked for the first 4 seconds). Everyone else runs a 56 m sunken trench toward that door (sloped grassy banks, a fence on each rim, floodlights, concrete arches across it), seen from a high three-quarter camera like Dead Ground; arches between you and the camera turn see-through. Posts, blocks and walls always hide you; low junk only hides you while you crouch (hold C or CTRL, or tap ACT on touch). Shot players spectate until the next game. The layout lives in `public/js/shared/sniperlay.js`, which the browser, the bots and the server anti-cheat all load, so they always agree on the cover.

Rounds run 60 to 120 seconds (Chug Off stays short, since it ends when someone finishes). Dead Ground's tractor is slowed to fit its longer round.
Before each game a briefing terminal explains the rules; it waits until every player has pressed READY (click it, or SPACE/Enter; bots are always ready). After 60s it starts anyway so one AFK player cannot stall the match.
Points = how many players you outlasted. Most points after the last game wins.

## Run locally
    npm install
    npm start        # http://localhost:3000
    npm test         # headless smoke test (boots the server, plays a chug+sort match, ~80s)

## Deploy on Render
New > Web Service > pick the repo. Build `npm install`, start `npm start` (or use render.yaml). Render sets PORT.
Rooms are kept in memory, so a restart ends running matches. Free plan sleeps when idle.

Debug: `MP_ORDER=laser,press npm start` forces the game order.

Audio: all music and sound effects are generated live in the browser (WebAudio), so there is nothing to license. Eerie ambient music plays in the menu and lobby, driving horror music during games, plus tractor, explosions, footsteps and more. To use your own menu track instead, put it at `public/music/theme.mp3`. The Sound button (or M) mutes everything.

Characters: `public/models/PSX_Janitor.glb` is the "PSX Night Shift" janitor model (its licence allows use in games but not redistributing the raw files as an asset pack, so keep this repo private if you can).

## Client layout
Plain ES modules served as-is (no build step). `public/index.html` holds only the markup, the three.js importmap and `<script type="module" src="/js/main.js">`.

| File | What it holds |
| --- | --- |
| `public/css/style.css` | All styles |
| `public/js/main.js` | Entry point: imports every module and mini-game, then boots (waits for the character model, renders the menu, connects) |
| `public/js/constants.js` | Arena size `W`/`H`/`FL`, body colours, sort colours/keys, hat count |
| `public/js/helpers.js` | `$`, `h()` DOM builder, `rng`, `clamp`, `pick` |
| `public/js/sound.js` | WebAudio: `tone`/`noise`, procedural music (`musicMode`), tractor engine loop, `spatial`, the `SFX` table |
| `public/js/state.js` | `st` (shared mutable values: `G`, `session`, `muted`), `S` (view state), save data, achievements and unlocks |
| `public/js/net.js` | WebSocket connect/reconnect, `tx`, `toast`, server message handling |
| `public/js/draw2d.js` | 2D canvas worker and hat drawing (HUD, avatars, hat icons) |
| `public/js/menubg.js` | Live 3D waiting-room backdrop behind the menus |
| `public/js/menu.js` | Menu views: home, Customize (with 3D preview), intake, lobby, final results |
| `public/js/runtime.js` | Starting/leaving a mini-game, frame loop, keyboard/touch input (`keys`, `touch`), mute, death captions |
| `public/js/gl.js` | 3D basics: renderer (`R3`), world coords `wx`/`wz`/`proj`, procedural textures, material and mesh helpers |
| `public/js/workers3d.js` | 3D hats, the janitor model and fallback worker, `animWorker` |
| `public/js/envs.js` | Arenas: back alley, minefield, chug room |
| `public/js/game.js` | `makeGame`: the per-game object (players, snapshots, deaths, particles, movement, 3D draw) |
| `public/js/hud.js` | Scoreboard, timer, briefing terminal intro, YOU marker, results overlay, vignette |
| `public/js/modes.js` | `MODES` registry the mini-games add themselves to |
| `public/js/games/<key>.js` | One mini-game each: `press`, `belt`, `laser`, `barrel`, `sniper`, `mines`, `chug`, `sort`, `dark` (Last Bulb) |

An imported binding is read-only, so a value that several modules reassign lives on `st` in `state.js` (for example `st.G` is the running game). To add a mini-game, create `public/js/games/<key>.js` that sets `MODES.<key>`, and import it in `main.js`.
