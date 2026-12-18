# Death Party

Multiplayer 3D back-alley death games where survival is optional (2 to 5 players). Node + WebSockets + three.js (bundled in public/vendor), no build step.

No friends online? Pick "Play alone with bots" on the start screen, or use Add bot / Remove bot in the lobby (the host can add bots up to the 5-player cap).

Thirteen games. A match is 5 random games: Press Panic, Shredder Belt, Spin Cycle, Hot Barrel, Sniper Trench, Dead Ground, Chug Off, Sort-O-Matic, Last Bulb, Shower Time, Russian Roulette, Prison Yard Riot, Execution Chair. Points per round: 50 for every player you outlast, last place gets nothing.
Last Bulb: twelve bare bulbs over the alley. The doomed ones flicker, then the lights go out; anyone not standing in a pool under a surviving bulb is taken by something in the dark. Fewer bulbs survive each blackout. SPACE shoves.
Chug Off: mash SPACE to chug a beer; the winner gets a bottle smashed over their head by everyone else (and dies).
Dead Ground: a minefield with a sonar ping every 2s and a shredder tractor creeping east. One hit (mine, blast next to you, or tractor) takes your legs and you crawl; two kills you.
Sniper Alley: one player is a first-person sniper in a tower (mouse to look, click to shoot, right-click or Z to scope); everyone else runs the alley to the exit. Shot players spectate until the next game.
Before each game a briefing terminal explains the rules; it waits until every player has pressed READY (click it, or SPACE/Enter; bots are always ready). After 60s it starts anyway so one AFK player cannot stall the match.
Points = how many players you outlasted. Most points after the last game wins.

## Run locally
    npm install
    npm start        # http://localhost:3000

## Deploy on Render
New > Web Service > pick the repo. Build `npm install`, start `npm start` (or use render.yaml). Render sets PORT.
Rooms are kept in memory, so a restart ends running matches. Free plan sleeps when idle.

Debug: `MP_ORDER=laser,press npm start` forces the game order.

Audio: all music and sound effects are generated live in the browser (WebAudio), so there is nothing to license. Eerie ambient music plays in the menu and lobby, driving horror music during games, plus tractor, explosions, footsteps and more. To use your own menu track instead, put it at `public/music/theme.mp3`. The Sound button (or M) mutes everything.

Characters: `public/models/PSX_Janitor.glb` is the "PSX Night Shift" janitor model (its licence allows use in games but not redistributing the raw files as an asset pack, so keep this repo private if you can).
