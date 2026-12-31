export const C = {
  bg: '#080820',
  panel: '#0e0e35',
  panelHi: '#15154a',
  line: '#252558',
  lineHi: '#3a3a86',
  ink: '#ffffff',
  dim: '#c8a4ff',
  faint: '#5b5b96',
  gold: '#f9ca74',
  goldHi: '#ffeec2',
  amber: '#f0932b',
  good: '#7ee8a2',          // locked in
  rising: '#a8e86a',        // getting there — green, because growing is good
  bad: '#ff5f6d',
  teal: '#5ad9ff',
}

export const serif = "'Cinzel', Georgia, serif"
export const sans = "'Nunito', system-ui, -apple-system, sans-serif"

export const panel = (extra = {}) => ({
  background: C.panel,
  border: `2px solid ${C.line}`,
  borderRadius: 20,
  padding: '20px 18px',
  ...extra,
})

export const btn = (tone = 'gold', extra = {}) => {
  const tones = {
    gold:  { background: `linear-gradient(135deg,${C.gold},${C.amber})`, color: '#180a00', shadow: `0 0 22px ${C.gold}55` },
    ghost: { background: C.panelHi, color: C.ink, shadow: 'none' },
    good:  { background: `linear-gradient(135deg,${C.good},#3fbf75)`, color: '#052013', shadow: `0 0 22px ${C.good}44` },
    teal:  { background: `linear-gradient(135deg,${C.teal},#2b8fd0)`, color: '#03202e', shadow: `0 0 22px ${C.teal}44` },
  }
  const t = tones[tone] || tones.gold
  return {
    padding: '14px 18px',
    minHeight: 50,
    borderRadius: 14,
    border: tone === 'ghost' ? `2px solid ${C.lineHi}` : 'none',
    background: t.background,
    color: t.color,
    boxShadow: t.shadow,
    fontFamily: serif,
    fontWeight: 900,
    fontSize: 16,
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    touchAction: 'manipulation',
    ...extra,
  }
}

export const label = (extra = {}) => ({
  display: 'block',
  color: C.dim,
  fontFamily: serif,
  fontSize: 12.5,
  letterSpacing: 2,
  marginBottom: 7,
  ...extra,
})

export const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Nunito:wght@700;800;900&display=swap');
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;background:${C.bg};color:${C.ink};font-family:${sans};
  -webkit-text-size-adjust:100%;overscroll-behavior:none}
button{font-family:${sans}}
/* iPadOS treats a long press on a button as a text selection and throws up its
   own callout, which lands right on top of the movement pad when a child holds
   ▲ to walk down a corridor. Nothing in this game is text you'd want to select. */
button,canvas{-webkit-touch-callout:none;-webkit-user-select:none;
  -moz-user-select:none;-ms-user-select:none;user-select:none}
input,button{font-size:16px}                /* stops iOS zooming on focus */
:root{--H:100vh}
@supports(height:100dvh){:root{--H:100dvh}}
/* --- Screens ---------------------------------------------------------------
   --z comes from fit.js and is 1 everywhere except on a big monitor. */
.appear,.big{zoom:var(--z,1)}
.card{max-height:calc((var(--H) - 24px)/var(--z,1))}
.play{width:100%;max-width:900px;z-index:10}
.play .view{margin:0 auto}
.castle{--u:calc(1px*var(--z,1));position:fixed;inset:0;z-index:20;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr) clamp(calc(370*var(--u)),36vw,calc(500*var(--u)));background:#0b0a24;color:#fff;font:800 calc(15*var(--u))/1.35 Nunito,system-ui,sans-serif}
.castle button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.castle button:focus-visible{outline:3px solid #fff;outline-offset:2px}.castle button:disabled{cursor:default}
.castle h1{font:900 calc(27*var(--u))/1.1 Cinzel,Georgia,serif;color:#f9ca74;margin:0;text-wrap:balance;overflow-wrap:anywhere}.castle h2{font:800 calc(14*var(--u))/1.2 Nunito,sans-serif;color:#cfc0ff;margin:calc(14*var(--u)) 0 calc(7*var(--u))}.castle h2.big{font-size:calc(20*var(--u));color:#fff;margin:0}
.castle p{margin:calc(6*var(--u)) 0 calc(10*var(--u));color:#dcd3fb;font-weight:700;font-size:calc(14.5*var(--u))}
.c-stage{position:relative;overflow:hidden}.c-stage canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:manipulation;cursor:pointer}
.c-dead{position:absolute;inset:30% 10% auto;text-align:center}
.c-switch{position:absolute;left:max(calc(14*var(--u)),env(safe-area-inset-left));top:max(calc(14*var(--u)),env(safe-area-inset-top));min-height:calc(44*var(--u));padding:0 calc(16*var(--u));border-radius:99px;background:#1b1748e0;box-shadow:inset 0 0 0 2px #3f3a8c}
.c-tag{position:absolute;transform:translate(-50%,0);min-height:calc(40*var(--u));padding:0 calc(14*var(--u));border-radius:99px;background:#0b0a24e0;box-shadow:inset 0 0 0 2px #e4b04a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-panel{background:#15123c;overflow-y:auto;overflow-x:hidden;padding:calc(16*var(--u)) max(calc(18*var(--u)),env(safe-area-inset-right)) max(calc(18*var(--u)),env(safe-area-inset-bottom)) calc(18*var(--u));scrollbar-width:thin;scrollbar-color:#3f3a8c transparent}
.c-who{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.c-crest{flex:none;display:grid;justify-items:center;background:none;padding:0;font-size:calc(11.5*var(--u))!important}.c-who .c-perk{margin-top:calc(-9*var(--u));color:#f9ca74;font-size:calc(13.5*var(--u))}.c-ico{font-style:normal}
.c-who span{display:block;color:#cfc0ff;margin:calc(2*var(--u)) 0 calc(11*var(--u))}
.c-gold,.c-btn{display:block;width:100%;min-height:calc(52*var(--u));border-radius:calc(15*var(--u));background:#f9ca74!important;color:#241300!important;font:900 calc(17*var(--u))/1.15 Cinzel,Georgia,serif!important;padding:calc(6*var(--u)) calc(12*var(--u))}.c-gold:disabled{background:#2c2660!important;color:#b9b2e8!important}
.c-btn{background:#2a2568!important;color:#fff!important;box-shadow:inset 0 0 0 2px #4b45a3}.c-btn:disabled{opacity:.6}
.c-enter{min-height:calc(64*var(--u));font-size:calc(22*var(--u))!important;box-shadow:0 0 calc(26*var(--u)) #f9ca7455}
.c-ops{display:grid;grid-template-columns:repeat(2,1fr);gap:calc(7*var(--u))}.c-ops button{display:flex;align-items:center;gap:calc(9*var(--u));min-height:calc(50*var(--u));padding:calc(5*var(--u)) calc(12*var(--u));text-align:left;border-radius:calc(13*var(--u));background:#221e58;color:#b9b2e8;font-size:calc(14*var(--u))}.c-ops span{flex:1;min-width:0}.c-ops small{display:block;font-size:calc(11.5*var(--u));color:#cfc0ff}.c-ops em{font-style:normal;color:var(--c)}.c-ops b{font-size:calc(25*var(--u));line-height:1.1}
.c-ops button[aria-pressed=true]{color:#fff;box-shadow:inset 0 0 0 calc(3*var(--u)) var(--c)}.c-ops button[aria-pressed=true] b{color:var(--c)}
.c-nav{display:grid;grid-template-columns:1fr 1fr;gap:calc(8*var(--u));margin:calc(12*var(--u)) 0}.c-nav button{text-align:left;padding:calc(10*var(--u)) calc(11*var(--u));border-radius:calc(14*var(--u));background:#221e58;min-height:calc(58*var(--u));border:2px solid transparent}.c-nav b{display:block;font-size:calc(16*var(--u))}.c-nav span{color:#cfc0ff;font-size:calc(12.5*var(--u));font-weight:700}
.c-i button,.c-brave{display:grid;grid-template-columns:calc(27*var(--u)) minmax(0,1fr);column-gap:calc(8*var(--u));align-content:center}.c-nav .c-ico,.c-row .c-ico{grid-row:1/3;align-self:center;justify-self:center;font-size:calc(23*var(--u));line-height:1}
.c-nav .c-paper{grid-column:1/-1;background:#ece3c9;color:#2a241b}.c-nav .c-paper span{color:#5c4f38}
.c-nav button.new{border-color:#f9ca74}.c-nav button.new span{color:#f9ca74}
.c-gem{display:inline-block;width:.62em;height:.62em;margin:0 .42em .04em .1em;transform:rotate(45deg);background:linear-gradient(135deg,#dff8ff,#4fc3f0);border-radius:.1em}
.c-card{background:#1b174b;border-radius:calc(16*var(--u));padding:calc(12*var(--u)) calc(14*var(--u));margin:calc(10*var(--u)) 0}
.c-line{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.c-line span{color:#cfc0ff;font-size:calc(13.5*var(--u))}.c-line .c-purse{color:#9fe8ff;font-size:calc(17*var(--u))}
.c-bar{height:calc(9*var(--u));border-radius:9px;background:#0a0826;overflow:hidden;margin:calc(8*var(--u)) 0 calc(4*var(--u))}.c-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#f0932b,#f9ca74)}
.c-next{display:grid;grid-template-columns:1fr 1fr;gap:calc(8*var(--u))}.c-next figure{margin:0;text-align:center}.c-next img,.c-next figure>span{display:block;width:100%;height:calc(88*var(--u));object-fit:contain}.c-next figcaption{font-size:calc(12*var(--u));line-height:1.25;color:#cfc0ff;font-weight:700}.c-next b{display:block;color:#f9ca74;font-size:calc(13.5*var(--u))}
.c-pts{color:#f9ca74;font-size:calc(25*var(--u));line-height:1}.c-pts small{font-size:calc(14*var(--u));color:#cfc0ff}.c-pill{flex:none;min-height:calc(40*var(--u));padding:0 calc(12*var(--u));border-radius:13px;background:#12344a;color:#9fe8ff!important;box-shadow:inset 0 0 0 2px #46b7dd;font-size:calc(14*var(--u))!important}.c-pill b{color:#fff;font-size:calc(17*var(--u))}
.castle .c-togo{text-align:center;color:#fff;font-weight:900;margin:calc(7*var(--u)) 0 calc(4*var(--u));font-size:calc(15*var(--u))}.c-togo b{color:#f9ca74;font-size:calc(21*var(--u))}
.c-in{display:flex;justify-content:center;gap:7px;margin-top:calc(5*var(--u))}.c-in span{display:flex;align-items:center;gap:5px;height:calc(26*var(--u));padding:0 9px;border-radius:9px;background:#14123a;color:var(--c);box-shadow:inset 0 0 0 2px var(--c);font:900 calc(19*var(--u))/1 Nunito,sans-serif}.c-in i{width:10px;height:12px;border-radius:3px;background:#ffffffd0}
.c-worn{display:grid;gap:calc(6*var(--u))}.c-worn div{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#221e58;border-radius:calc(13*var(--u));padding:calc(5*var(--u)) calc(6*var(--u)) calc(5*var(--u)) calc(13*var(--u))}.c-worn button{flex:none;min-height:calc(40*var(--u));padding:0 calc(14*var(--u));border-radius:calc(11*var(--u));background:#3a3590}.castle .c-note{font-size:calc(13*var(--u));color:#cfc0ff}
.c-check{display:flex;align-items:center;gap:9px;min-height:calc(36*var(--u));color:#cfc0ff;font-size:calc(13*var(--u));cursor:pointer}.c-check input{width:18px;height:18px;accent-color:#f9ca74}.c-row em{white-space:nowrap}.c-row.c-tog[aria-pressed]{box-shadow:none}
.c-link{display:block;margin:calc(8*var(--u)) auto 0;background:none;min-height:calc(44*var(--u));padding:0 14px;color:#cfc0ff!important;text-decoration:underline}
.c-list{display:grid;gap:calc(8*var(--u));margin:calc(8*var(--u)) 0 calc(12*var(--u))}.c-row{text-align:left;padding:calc(10*var(--u)) calc(14*var(--u));border-radius:calc(14*var(--u));background:#221e58}.c-row b{display:block;font-size:calc(16.5*var(--u))}.c-row span{display:block;color:#cfc0ff;font-size:calc(13*var(--u));font-weight:700}.c-row em{font-style:normal;color:var(--c,#f9ca74)}
.c-row[aria-pressed=true],.c-nav button[aria-pressed=true]{box-shadow:0 0 0 calc(3*var(--u)) var(--c,#f9ca74)}.c-nav.small button{box-shadow:none}
.c-form{display:grid;grid-template-columns:1fr auto;gap:8px}.c-form input{min-width:0;font:800 16px Nunito,sans-serif;font-size:max(16px,calc(17*var(--u)));color:#fff;background:#0a0826;border:2px solid #4b45a3;border-radius:14px;padding:0 14px}.c-form button{width:auto;padding:0 22px}
.c-head{display:flex;align-items:center;gap:calc(10*var(--u));margin-bottom:calc(6*var(--u))}.c-back{flex:none;width:calc(46*var(--u));height:calc(46*var(--u));border-radius:50%;background:#2a2568;font-size:calc(24*var(--u))!important;line-height:1!important}
.c-chips{display:flex;flex-wrap:wrap;gap:calc(7*var(--u));margin:calc(10*var(--u)) 0}.c-chips button{min-height:calc(40*var(--u));padding:0 calc(12*var(--u));border-radius:99px;background:#221e58;font-size:calc(13*var(--u))}.c-chips .can{box-shadow:inset 0 0 0 2px #5ad9ff}.c-chips .mine{color:#b8ec8a}.c-chips .shut{color:#8f87c4}.c-chips button[aria-pressed=true]{background:#f9ca74;color:#241300}
.castle.c-moved{z-index:60;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;background:#0b0a24c9}.c-moved .c-panel{border-radius:calc(22*var(--u));width:min(94vw,calc(520*var(--u)));max-height:94dvh;padding:calc(20*var(--u));text-align:center;box-shadow:0 0 0 2px #e4b04a,0 20px 60px #0009}.c-moved .c-btn{margin-top:calc(8*var(--u))}
.c-was{display:flex;align-items:center;justify-content:center;gap:calc(10*var(--u));margin:calc(8*var(--u)) 0}.c-was figure{margin:0;display:grid;justify-items:center;min-width:0}.c-was img,.c-was canvas{max-width:32vw;height:auto!important;aspect-ratio:1}.c-was figcaption{color:#cfc0ff;font-size:calc(14*var(--u))}.c-was>i{font:900 calc(34*var(--u))/1 Nunito,sans-serif;color:#f9ca74}
.c-login .c-panel{display:flex;padding:calc(10*var(--u))}.c-login .login{margin:auto;padding:0!important}.c-login .loginHat{display:none}
.c-flash{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 32% 60%,#fff6d8,#b48cff 45%,#2a1a6e);opacity:0}.leaving .c-flash{transition:opacity .8s ease-in .35s;opacity:1}
@media(max-aspect-ratio:1/1){.castle{grid-template:minmax(0,50%) minmax(0,1fr)/minmax(0,1fr)}.c-flash{background:radial-gradient(circle at 50% 30%,#fff6d8,#b48cff 45%,#2a1a6e)}.c-panel{padding-left:max(18px,calc(50vw - 330px));padding-right:max(18px,calc(50vw - 330px))}}
@media(max-aspect-ratio:1/1) and (max-width:560px){.castle{grid-template-rows:minmax(0,40%) minmax(0,1fr)}}
@media(max-aspect-ratio:1/1){.castle.c-login{grid-template-rows:minmax(0,33%) minmax(0,1fr)}}@media(max-aspect-ratio:1/1) and (max-width:560px){.castle.c-login{grid-template-rows:minmax(0,27%) minmax(0,1fr)}}
@media(max-height:660px) and (min-aspect-ratio:1/1){.c-panel{padding-top:10px}.c-enter{min-height:54px}.castle h1{font-size:24px}.castle h2{margin:9px 0 5px}.c-nav{margin:9px 0}}
.overview{position:absolute;inset:0;z-index:4;pointer-events:none;container-type:size;display:flex;justify-content:center;align-items:flex-start}
.sum3d{margin-top:-2px;padding:.12em .7em .2em;border-radius:0 0 .42em .42em;background:linear-gradient(#0a0824f2,#1a1550f2);border:2px solid;border-top:0;font-weight:900;font-size:clamp(30px,min(13cqh,11.5cqw),84px);line-height:1.12;color:#fff;white-space:nowrap}
.win3d{width:100%;max-width:440px;padding:0 14px 18px;box-sizing:border-box;overflow-y:auto}
@media (min-width:760px) and (min-aspect-ratio:1/1){.win3d{max-width:920px;display:grid;grid-template-columns:1fr 1.1fr;gap:0 22px;align-items:center}}
.play:not(.beside) .pad{min-height:212px}
.play .answers{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:5px}
.play.beside .answers{grid-template-columns:1fr 1fr}
.play.beside{max-width:none;display:grid;gap:0 14px;justify-content:center;align-content:center;
  grid-template:auto auto 1fr/auto calc(236px*var(--z,1))}
.play.beside .view{grid-area:1/1/4/2;margin:0}
.play.beside>.big{grid-column:2}
.play.beside .chips{flex-wrap:wrap}
.play.beside .chips>*{flex:1 0 42% !important}
.play.beside .pad{align-self:end}
/* Wider than tall: one long column becomes two, so there is less to scroll. */
@media (min-width:900px) and (min-aspect-ratio:1/1),(min-width:640px) and (max-height:560px){
  .hub,.duo{max-width:960px !important;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 22px;align-items:center}
  .hub,.duo.top{align-items:start}
  .hub .extras{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}
  .nests{max-width:860px !important}
  .nests .four{grid-template-columns:repeat(4,1fr) !important}
  .shelves{max-width:900px !important}
  .shelves .pairs{grid-template-columns:repeat(2,minmax(0,1fr)) !important}
}
/* A small laptop: the big picture gives way so that the button under it shows. */
@media (max-height:700px) and (min-width:640px){.hub .wf{zoom:.78}.hub .extras button{min-height:44px !important}}
@media (max-height:560px) and (min-width:640px){.hub .wf{zoom:.5}.duo canvas{max-width:100%}}
@media (max-height:600px) and (min-width:640px){.login{zoom:.86}}
/* Too short for a keypad under the question: it goes beside it. */
@media (max-height:680px) and (min-width:620px){
  .door{max-width:640px !important;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18px;align-content:start}
  .door>*{grid-column:1}
  .door>.keys{grid-column:2;grid-row:1/span 9;margin-top:0 !important;align-self:start;position:sticky;top:0}
  .nests{padding-top:0 !important}
  .nests>.wf{display:none}
}
.star{position:absolute;border-radius:50%;background:#fff;opacity:.55;
  animation:tw var(--dr) ease-in-out var(--dl) infinite alternate;pointer-events:none}
@keyframes tw{from{opacity:.12;transform:scale(.7)}to{opacity:.85;transform:scale(1.25)}}
.appear{animation:ap .45s cubic-bezier(.2,.9,.3,1.2) both}
@keyframes ap{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
.wf{animation:wfl 3.4s ease-in-out infinite}
@keyframes wfl{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-12px) rotate(2deg)}}
.shake{animation:sh .42s}
@keyframes sh{0%,100%{transform:translateX(0)}20%{transform:translateX(-9px)}40%{transform:translateX(9px)}60%{transform:translateX(-6px)}80%{transform:translateX(6px)}}
.bh{transition:transform .12s ease, filter .12s ease}
.bh:active{transform:scale(.95)}
.bh:hover{filter:brightness(1.08)}
.pop{animation:pp 1.4s ease-out forwards;pointer-events:none}
@keyframes pp{0%{opacity:0;transform:translateY(6px) scale(.7)}18%{opacity:1;transform:translateY(-10px) scale(1.18)}100%{opacity:0;transform:translateY(-64px) scale(1)}}
/* The same pop, but it HOLDS. "The exit is sealed" is an instruction, not a
   flourish: it has to stay up long enough to be read by someone who is still
   learning to read. */
.popLong{animation:ppl 3.6s ease-out forwards;pointer-events:none}
@keyframes ppl{0%{opacity:0;transform:translateY(8px) scale(.75)}
  9%{opacity:1;transform:translateY(-8px) scale(1.1)}
  16%,74%{opacity:1;transform:translateY(-8px) scale(1)}
  100%{opacity:0;transform:translateY(-40px) scale(1)}}
.spark{position:absolute;pointer-events:none;animation:sp 1s ease-out forwards}
@keyframes sp{0%{opacity:0;transform:translate(0,0) scale(.4)}25%{opacity:1}100%{opacity:0;transform:translate(var(--tx),var(--ty)) scale(1.5)}}
.flare{position:fixed;inset:0;pointer-events:none;animation:fl .6s ease-out forwards;
  background:radial-gradient(circle at 50% 55%,rgba(255,238,194,.55),rgba(249,202,116,.15) 40%,transparent 72%)}
@keyframes fl{from{opacity:1}to{opacity:0}}
.pulseRing{animation:pr 1.1s ease-in-out infinite}
@keyframes pr{0%,100%{box-shadow:0 0 0 0 rgba(249,202,116,.5)}50%{box-shadow:0 0 0 12px rgba(249,202,116,0)}}
.spinner{display:inline-block;animation:sn 1s linear infinite}
@keyframes sn{to{transform:rotate(360deg)}}

/* --- The rank-up celebration ---------------------------------------------
   Earning new robes is the reward the whole point ladder is built around, so
   it gets its own entrance rather than sharing the win screen's. The banner
   drops in and overshoots; the ribbon sweeps a shine across it; the confetti
   falls from above the fold. All of it stops under prefers-reduced-motion. */
.rankIn{animation:rkin .75s cubic-bezier(.18,1.3,.4,1) both}
@keyframes rkin{0%{opacity:0;transform:scale(.55) translateY(-26px) rotate(-4deg)}
  60%{opacity:1;transform:scale(1.06) translateY(0) rotate(1deg)}
  100%{opacity:1;transform:scale(1) translateY(0) rotate(0)}}
.rankGlow{animation:rkg 2.2s ease-in-out infinite}
@keyframes rkg{0%,100%{box-shadow:0 0 22px 2px rgba(249,202,116,.35), inset 0 0 26px rgba(249,202,116,.12)}
  50%{box-shadow:0 0 42px 8px rgba(249,202,116,.6), inset 0 0 40px rgba(249,202,116,.22)}}
.shine{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none}
.shine::after{content:'';position:absolute;top:-60%;left:-140%;width:60%;height:220%;
  transform:rotate(18deg);animation:shn 2.8s ease-in-out .6s infinite;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.36),transparent)}
@keyframes shn{0%{left:-140%}45%,100%{left:160%}}
.confetti{position:fixed;top:-6vh;pointer-events:none;z-index:40;
  animation:cfl var(--dur) linear var(--dl) forwards}
@keyframes cfl{0%{opacity:0;transform:translateY(0) rotate(0)}
  8%{opacity:1}
  100%{opacity:0;transform:translateY(112vh) rotate(var(--spin))}}
.bigStar{animation:bst 1.6s ease-in-out infinite}
@keyframes bst{0%,100%{transform:scale(1) rotate(-6deg)}50%{transform:scale(1.14) rotate(6deg)}}
@media (prefers-reduced-motion: reduce){
  .rankIn,.rankGlow,.shine::after,.confetti,.bigStar{animation:none}
  .confetti{display:none}
}
/* The sign-in screen on a short touch screen. The app draws its own keypad
   there, so the reminder to write the passcode down has to be paid for in
   height or it pushes the BEGIN key off the bottom. The hat, the tagline and the
   reminder's own picture pay; its words stay. signintest measures it. */
.loginHat{font-size:66px;margin-bottom:4px}
.loginNote{padding:10px 13px;margin-bottom:14px}
.loginNoteIcon{font-size:27px;line-height:1}
.loginNoteAsk{font-size:15px}
@media (max-height:860px) and (pointer:coarse),(max-height:720px){
  .loginHat{font-size:26px;margin-bottom:0}
  .loginNote{padding:8px 11px;margin-bottom:10px}
  .loginNoteIcon{display:none}
  .loginNoteAsk{font-size:14px}
  .loginTag{visibility:hidden;height:8px;margin:0 !important}
}
.scroll{overflow-y:auto;-webkit-overflow-scrolling:touch}
.scroll::-webkit-scrollbar{width:8px}
.scroll::-webkit-scrollbar-thumb{background:${C.lineHi};border-radius:8px}
@media (prefers-reduced-motion: reduce){
  .wf,.pulseRing,.star{animation:none}
}
`
