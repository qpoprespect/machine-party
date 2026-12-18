/* Entry point. Modules are listed in the order the sections ran in the old single script;
   each one imports what it needs, so this list only makes sure every module (and every mini-game) loads. */
import "./constants.js";
import "./helpers.js";
import "./sound.js";
import {st} from "./state.js";
import {connect} from "./net.js";
import "./draw2d.js";
import "./menubg.js";
import {render} from "./menu.js";
import "./runtime.js";
import "./gl.js";
import {JANP} from "./workers3d.js";
import "./envs.js";
import "./game.js";
import "./hud.js";
import "./modes.js";
import "./games/press.js";
import "./games/belt.js";
import "./games/laser.js";
import "./games/barrel.js";
import "./games/shower.js";
import "./games/sniper.js";
import "./games/mines.js";
import "./games/chug.js";
import "./games/sort.js";
import "./games/dark.js";

/* ================= boot ================= */
window.__mp=function(){return st.G};
Promise.race([JANP,new Promise(function(r){setTimeout(r,5000)})]).then(function(){render();connect()});
