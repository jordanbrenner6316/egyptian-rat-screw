// =====================
// ERS Arcade v3
// - Card face: "Egyptian Rat" cursive center, rat + real pyramid corners (SVG)
// - Egyptian theme supported (CSS changes separate)
// - Dramatic delay before awarding challenge-ending piles
// - Computer continues automatically after winning a pile
// - SFX only (Web Audio API)
// =====================

// ---------- DOM ----------
const statusEl = document.getElementById("status");
const playerCountEl = document.getElementById("playerCount");
const computerCountEl = document.getElementById("computerCount");
const centerCountEl = document.getElementById("centerCount");
const cardStageEl = document.getElementById("cardStage");
const slapLivesEl = document.getElementById("slapLives");

const playBtn = document.getElementById("playBtn");
const slapBtn = document.getElementById("slapBtn");

const drawerToggle = document.getElementById("drawerToggle");
const drawer = document.getElementById("drawer");
const drawerClose = document.getElementById("drawerClose");
const restartBtn = document.getElementById("restartBtn");
const soundToggle = document.getElementById("soundToggle");
const volumeSlider = document.getElementById("volume");

// Local background override — prefer `window.LOCAL_BACKGROUND_URL` (set via local-config.js).
// If not provided, defaults to empty string.
const LOCAL_BACKGROUND_URL = (typeof window !== 'undefined' && window.LOCAL_BACKGROUND_URL) ? window.LOCAL_BACKGROUND_URL : "";

// Stack elements for animation targets
const playerStackEl = document.querySelector(".stackBottom .stackPuck");
const computerStackEl = document.querySelector(".stackTop .stackPuck");

// ---------- State ----------
let deck = [];
let player = [];
let computer = [];
let center = [];

let turn = "player"; // "player" | "computer"
let busy = false;

// False-slap lives (player loses when this reaches 0)
let slapLives = 3;

// Challenge state
let challengeActive = false;
let challengeOwner = null;    // "player" | "computer"
let challengeTarget = null;   // "player" | "computer"
let challengeRemaining = 0;

// ---------- Utilities ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function dramaticRevealDelay() {
  // Lets the deciding card "sit" on screen before the pile flies away
  await sleep(900);
}

function createDeck() {
  const suits = ["spades", "hearts", "diamonds", "clubs"];
  const ranks = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];
  const out = [];
  for (const s of suits) for (const r of ranks) out.push({ rank: r, suit: s });
  return out;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function isFace(card) {
  return card.rank === "J" || card.rank === "Q" || card.rank === "K" || card.rank === "A";
}

function faceTries(card) {
  if (card.rank === "A") return 4;
  if (card.rank === "K") return 3;
  if (card.rank === "Q") return 2;
  if (card.rank === "J") return 1;
  return 0;
}

function suitSymbol(suit) {
  if (suit === "spades") return "♠";
  if (suit === "hearts") return "♥";
  if (suit === "diamonds") return "♦";
  return "♣";
}

function suitColor(suit) {
  return (suit === "hearts" || suit === "diamonds") ? "#d11" : "#111";
}

// ---------- Pyramid icon (consistent, no emoji variance) ----------
// Pyramid/rat decorations removed per user request.

// ---------- SVG Card Render (no licensing issues) ----------
function renderCardSVG(card) {
  const sym = suitSymbol(card.suit);
  const color = suitColor(card.suit);
  const rank = card.rank;

  // Decorations removed: no pyramid or rat on card faces.

  return `
  <svg class="cardSvg" viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${rank} of ${card.suit}">
    <defs>
      <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/>
        <stop offset="1" stop-color="#f2f3f6"/>
      </linearGradient>
      <filter id="drop" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="b"/>
        <feOffset dy="10" result="o"/>
        <feColorMatrix in="o" type="matrix"
          values="0 0 0 0 0
                  0 0 0 0 0
                  0 0 0 0 0
                  0 0 0 .55 0" result="s"/>
        <feMerge>
          <feMergeNode in="s"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <rect x="10" y="10" width="230" height="330" rx="22" fill="url(#g)" stroke="#e5e7ee" stroke-width="3" filter="url(#drop)"/>
    <rect x="22" y="22" width="206" height="306" rx="18" fill="transparent" stroke="rgba(0,0,0,.06)" stroke-width="2"/>

    <!-- Rank/suit corners -->
    <text x="34" y="60" font-size="28" font-weight="800" fill="${color}" font-family="ui-sans-serif, system-ui">${rank}</text>
    <text x="34" y="88" font-size="26" font-weight="800" fill="${color}" font-family="ui-sans-serif, system-ui">${sym}</text>

    <g transform="translate(250,350) rotate(180)">
      <text x="34" y="60" font-size="28" font-weight="800" fill="${color}" font-family="ui-sans-serif, system-ui">${rank}</text>
      <text x="34" y="88" font-size="26" font-weight="800" fill="${color}" font-family="ui-sans-serif, system-ui">${sym}</text>
    </g>

    <!-- Decorative corners removed -->

    <!-- Center suit -->
    <text x="125" y="208" text-anchor="middle" font-size="120" font-weight="900"
          fill="${color}" font-family="ui-sans-serif, system-ui">${sym}</text>

    <!-- Center script title removed -->
  </svg>`;
}

function renderCardBackSVG() {
  // Decorations removed from card back.

  return `
  <svg class="cardSvg" viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Card back">
    <defs>
      <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#0a1026"/>
        <stop offset="1" stop-color="#040714"/>
      </linearGradient>
      <linearGradient id="neon" x1="0" x2="1">
        <stop offset="0" stop-color="rgba(235,190,110,.55)"/>
        <stop offset="1" stop-color="rgba(120,200,220,.45)"/>
      </linearGradient>
    </defs>

    <rect x="10" y="10" width="230" height="330" rx="22" fill="url(#bg)" stroke="rgba(255,255,255,.18)" stroke-width="3"/>
    <rect x="24" y="24" width="202" height="302" rx="18" fill="transparent" stroke="url(#neon)" stroke-width="3" opacity=".9"/>

    <!-- Decorative corners removed from back -->

    <circle cx="125" cy="175" r="86" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.12)"/>
    <!-- Back script title removed -->
  </svg>`;
}

function setCardStage(cardOrNull) {
  cardStageEl.innerHTML = cardOrNull ? renderCardSVG(cardOrNull) : renderCardBackSVG();
}

// ---------- SFX (Web Audio API) ----------
const SFX = (() => {
  let ctx = null;
  let enabled = true;
  let volume = 0.7;

  function ensureCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  function setEnabled(v) { enabled = v; }
  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); }

  function beep({ freq = 440, dur = 0.06, type = "sine", gain = 0.12 }) {
    if (!enabled) return;
    const ac = ensureCtx();

    const o = ac.createOscillator();
    const g = ac.createGain();

    o.type = type;
    o.frequency.value = freq;

    const t = ac.currentTime;
    const amp = Math.max(0.0001, gain * volume);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o.connect(g);
    g.connect(ac.destination);

    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function deal() {
    beep({ freq: 740, dur: 0.05, type: "triangle", gain: 0.10 });
    setTimeout(() => beep({ freq: 980, dur: 0.05, type: "triangle", gain: 0.08 }), 55);
  }

  function slap() {
    beep({ freq: 190, dur: 0.07, type: "square", gain: 0.12 });
    setTimeout(() => beep({ freq: 120, dur: 0.06, type: "square", gain: 0.10 }), 35);
  }

  function bad() {
    // low negative tone for an incorrect slap
    beep({ freq: 110, dur: 0.12, type: "sine", gain: 0.06 });
    setTimeout(() => beep({ freq: 90, dur: 0.09, type: "sine", gain: 0.05 }), 90);
  }

  function win() {
    beep({ freq: 660, dur: 0.08, type: "sine", gain: 0.11 });
    setTimeout(() => beep({ freq: 880, dur: 0.08, type: "sine", gain: 0.11 }), 85);
    setTimeout(() => beep({ freq: 1100, dur: 0.10, type: "sine", gain: 0.12 }), 170);
  }

  return { ensureCtx, setEnabled, setVolume, deal, slap, win, bad };
})();

// ---------- UI updates ----------
function updateCounts() {
  playerCountEl.textContent = String(player.length);
  computerCountEl.textContent = String(computer.length);
  centerCountEl.textContent = String(center.length);
}

function updateSlapLivesUI() {
  if (!slapLivesEl) return;
  slapLivesEl.textContent = String(slapLives);
  const parent = slapLivesEl.parentElement;
  if (parent) {
    if (slapLives <= 1) parent.classList.add('low'); else parent.classList.remove('low');
  }
}

function setStatus(msg) {
  statusEl.textContent = msg;
}

function resetChallenge() {
  challengeActive = false;
  challengeOwner = null;
  challengeTarget = null;
  challengeRemaining = 0;
}

function setBusy(v) {
  busy = v;
  playBtn.disabled = v;
  // Keep slap available during normal play so player can react.
}

// ---------- Slap detection / CPU slap ----------
let slapPending = false;
let slapTimeout = null;
// Slap speed: slider value where lower = slower, higher = faster. Range: 0.5..2
// Default 1.2 (slightly faster than baseline). The code maps this value
// to an inverse delay so dragging right increases CPU speed.
let slapSpeedMultiplier = 1.2;

function clearSlapPending() {
  if (slapTimeout) {
    clearTimeout(slapTimeout);
    slapTimeout = null;
  }
  slapPending = false;
  // Only disable slap if there's no cards
  slapBtn.disabled = center.length === 0;
}

function isSlapValid() {
  if (center.length < 2) return false;
  const last = center[center.length - 1].rank;
  const prev = center[center.length - 2].rank;
  if (last === prev) return true; // double
  if (center.length >= 3) {
    const third = center[center.length - 3].rank;
    if (last === third) return true; // sandwich
  }
  return false;
}

function scheduleComputerSlap() {
  if (slapPending) return;
  slapPending = true;
  // allow UI slap while CPU is thinking
  slapBtn.disabled = false;

  // Map the slider to an inverse reaction delay with more variance:
  // slider range 0.5..2 -> mean delay range DELAY_MAX..DELAY_MIN
  const SLIDER_MIN = 0.5;
  const SLIDER_MAX = 2;
  const DELAY_MIN = 150; // fastest possible reaction (ms)
  const DELAY_MAX = 900; // slowest possible reaction (ms)
  const VARIANCE = 300; // +/- variance around mean

  const frac = Math.max(0, Math.min(1, (slapSpeedMultiplier - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)));
  const mean = Math.round(DELAY_MAX - frac * (DELAY_MAX - DELAY_MIN));
  const variance = Math.floor(Math.random() * (VARIANCE * 2 + 1)) - VARIANCE; // -VAR..+VAR
  let delay = mean + variance;
  delay = Math.max(DELAY_MIN, Math.min(DELAY_MAX, delay));
  slapTimeout = setTimeout(() => {
    slapTimeout = null;
    if (!slapPending) return;
    // If center became empty or invalid, bail
    if (center.length === 0 || !isSlapValid()) {
      clearSlapPending();
      return;
    }
    SFX.slap();
    awardCenter("computer", "slap");
    clearSlapPending();
  }, delay);
}

function handlePossibleSlap() {
  // Called after each card is played
  if (isSlapValid()) {
    setStatus("Slap!");
    scheduleComputerSlap();
  } else {
    // No slap condition: ensure slap button state
    slapBtn.disabled = center.length === 0;
  }
}

// ---------- Animation: fly a card from center to target stack ----------
function flyCardTo(targetEl) {
  const rectFrom = cardStageEl.getBoundingClientRect();
  const rectTo = targetEl.getBoundingClientRect();

  const startX = rectFrom.left + rectFrom.width / 2 - 60;
  const startY = rectFrom.top + rectFrom.height / 2 - 84;

  const endX = rectTo.left + rectTo.width / 2 - 60;
  const endY = rectTo.top + rectTo.height / 2 - 84;

  const dx = endX - startX;
  const dy = endY - startY;

  const el = document.createElement("div");
  el.className = "flyCard";
  el.style.left = `${startX}px`;
  el.style.top = `${startY}px`;
  el.style.setProperty("--dx", `${dx}px`);
  el.style.setProperty("--dy", `${dy}px`);
  el.innerHTML = cardStageEl.innerHTML || renderCardBackSVG();

  document.body.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

// ---------- Big result flash ----------
function flashResult(message, winner = "player", duration = 900) {
  const el = document.createElement("div");
  const cls = winner === "player" ? "player" : (winner === "computer" ? "computer" : "incorrect");
  el.className = `bigResult ${cls}`;
  el.textContent = message;
  document.body.appendChild(el);
  // trigger show
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 220);
  }, duration);
}

// ---------- End-game overlay ----------
function showEndOverlay(result) {
  // result: 'win' | 'lose'
  // remove existing overlay if present
  const existing = document.querySelector('.endOverlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.className = 'endOverlay';

  const title = result === 'win' ? 'You Win!' : 'You Lose';
  overlay.innerHTML = `
    <div class="endCard ${result}">
      <h1>${title}</h1>
      <p class="endHint">Press any arrow key to start a new game</p>
    </div>
  `;

  document.body.appendChild(overlay);
  // small celebratory sound on win
  if (result === 'win') SFX.win();

  setBusy(true);

  function keyHandler(e) {
    if (!e.code) return;
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      document.removeEventListener('keydown', keyHandler);
      overlay.remove();
      startGame();
    }
  }

  document.addEventListener('keydown', keyHandler);

  // clicking overlay also restarts
  overlay.addEventListener('click', () => {
    document.removeEventListener('keydown', keyHandler);
    overlay.remove();
    startGame();
  });
}

// ---------- Core mechanics ----------
function awardCenter(winner, reason = null) {
  if (center.length === 0) return;

  // cancel any pending slap attempts
  clearSlapPending();

  if (winner === "player") {
    flyCardTo(playerStackEl);
    player.push(...center);
    setStatus("You win the pile!");
    SFX.win();
    // big result flash
    flashResult(reason === "slap" ? "You win the slap!" : "You win the pile!", "player");
  } else {
    flyCardTo(computerStackEl);
    computer.push(...center);
    setStatus("Computer wins the pile.");
    flashResult(reason === "slap" ? "Computer wins the slap!" : "Computer wins the pile.", "computer");
  }

  center = [];
  resetChallenge();
  setCardStage(null);
  updateCounts();

  // If someone collected all cards (52), end the game immediately
  if (player.length === 52) {
    setStatus("You collected all 52 cards — you win!");
    // show overlay and stop
    showEndOverlay('win');
    return;
  }
  if (computer.length === 52) {
    setStatus("Computer collected all 52 cards — you lost.");
    showEndOverlay('lose');
    return;
  }

  // Winner takes the next turn
  turn = winner;

  // If computer won, it continues automatically — but avoid re-entering
  // the resolver if it's already running (prevents double-draw glitches).
  if (turn === "computer" && !busy) {
    resolveComputerIfNeeded();
  }
}

function endIfEmpty() {
  if (player.length === 0) {
    setStatus("You lost! Hit Restart.");
    showEndOverlay('lose');
    return true;
  }
  if (computer.length === 0) {
    setStatus("You win! Hit Restart.");
    showEndOverlay('win');
    return true;
  }
  return false;
}

function drawOne(side) {
  const hand = side === "player" ? player : computer;
  if (hand.length === 0) return null;
  const card = hand.shift();
  center.push(card);
  setCardStage(card);
  updateCounts();
  return card;
}

// ---------- Face-card challenge rules ----------
async function resolveComputerIfNeeded(speedFactor = 1) {
  if (turn !== "computer") return;

  setBusy(true);

  while (turn === "computer") {
    if (endIfEmpty()) break;

    // slightly slower computer pacing (adjustable by `speedFactor`)
    await sleep(Math.round(1300 * speedFactor));

    const c = drawOne("computer");
    if (!c) { endIfEmpty(); break; }
    SFX.deal();
    // Check for slap opportunities immediately after a deal
    handlePossibleSlap();

    if (isFace(c)) {
      challengeActive = true;
      challengeOwner = "computer";
      challengeTarget = "player";
      challengeRemaining = faceTries(c);
      setStatus(`Computer played a face card. You have ${challengeRemaining} tries.`);
      turn = "player";
      break;
    }

    if (challengeActive && challengeTarget === "computer") {
      challengeRemaining -= 1;

      if (challengeRemaining <= 0) {
        await dramaticRevealDelay();
        awardCenter(challengeOwner);
        if (turn !== "computer") break;
        continue;
      } else {
        setStatus(`Computer tries: ${challengeRemaining} left.`);
        continue;
      }
    } else {
      setStatus("Computer played. Your turn.");
      turn = "player";
      break;
    }
  }

  setBusy(false);
}

async function onPlay() {
  if (busy) return;
  SFX.ensureCtx();

  if (turn !== "player") {
    setStatus("Wait — computer is playing.");
    return;
  }

  if (endIfEmpty()) return;

  const c = drawOne("player");
  if (!c) { endIfEmpty(); return; }
  SFX.deal();
  // allow slap detection after player's card
  handlePossibleSlap();

  if (isFace(c)) {
    challengeActive = true;
    challengeOwner = "player";
    challengeTarget = "computer";
    challengeRemaining = faceTries(c);
    setStatus(`You played a face card. Computer has ${challengeRemaining} tries.`);
    turn = "computer";
    // Make CPU 30% faster when responding to the player's play
    const cpuResponseFactor = 0.7; // 30% faster
    await sleep(Math.round(1000 * cpuResponseFactor));
    await resolveComputerIfNeeded(cpuResponseFactor);
    return;
  }

  if (challengeActive && challengeTarget === "player") {
    challengeRemaining -= 1;

    if (challengeRemaining <= 0) {
      await dramaticRevealDelay();
      awardCenter(challengeOwner);
      return;
    } else {
      setStatus(`You have ${challengeRemaining} tries left.`);
      return;
    }
  }

  turn = "computer";
  setStatus("Computer thinking...");
  // Make CPU 30% faster when responding after the player plays
  const cpuResponseFactor = 0.7; // 30% faster
  await sleep(Math.round(1000 * cpuResponseFactor));
  await resolveComputerIfNeeded(cpuResponseFactor);
}

function onSlap() {
  if (busy) return;
  SFX.ensureCtx();

  if (center.length === 0) {
    setStatus("Nothing to slap.");
    return;
  }

  if (!isSlapValid()) {
    // incorrect slap: player loses one card to the center
    SFX.bad();
    // show explicit incorrect slap flash + status
    flashResult("Incorrect slap", "incorrect", 800);
    setStatus("Incorrect slap — penalty applied.");
    // consume one false-slap life
    slapLives = Math.max(0, slapLives - 1);
    updateSlapLivesUI();
    // If player used up all false slaps, they lose the game
    if (slapLives <= 0) {
      setStatus("Out of slaps — you lost.");
      showEndOverlay('lose');
      clearSlapPending();
      return;
    }
    if (player.length > 0) {
      center.push(player.shift());
      setStatus("Incorrect slap — you lose a card to the pile.");
      updateCounts();
      // If player ran out, end the game
      if (endIfEmpty()) return;
      // After penalty, check if slap condition now exists
      handlePossibleSlap();
    } else {
      setStatus("Bad slap.");
    }
    clearSlapPending();
    return;
  }

  SFX.slap();
  clearSlapPending();
  awardCenter("player", "slap");
}

// ---------- Restart ----------
function startGame() {
  deck = createDeck();
  shuffle(deck);
  player = deck.slice(0, 26);
  computer = deck.slice(26);
  center = [];
  turn = "player";
  resetChallenge();
  setCardStage(null);
  updateCounts();
  // reset false-slap lives
  slapLives = 3;
  updateSlapLivesUI();
  setBusy(false);
  slapBtn.disabled = true;
  setStatus("Click Play to start.");
}

function onRestart() {
  SFX.ensureCtx();
  startGame();
}

// ---------- Drawer ----------
function openDrawer() {
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
}

function closeDrawer() {
  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
}

// ---------- Wire up ----------
document.addEventListener("DOMContentLoaded", () => {
  // Drawer
  drawerToggle.addEventListener("click", openDrawer);
  drawerClose.addEventListener("click", closeDrawer);

  // Controls
  restartBtn.addEventListener("click", onRestart);

  soundToggle.addEventListener("change", (e) => {
    SFX.setEnabled(Boolean(e.target.checked));
  });

  volumeSlider.addEventListener("input", (e) => {
    SFX.setVolume(parseFloat(e.target.value));
  });

  // Slap speed control
  const slapSpeed = document.getElementById("slapSpeed");
  const slapSpeedVal = document.getElementById("slapSpeedVal");
  if (slapSpeed) {
    slapSpeed.value = String(slapSpeedMultiplier);
    slapSpeedVal.textContent = `${parseFloat(slapSpeed.value).toFixed(2)}×`;
    slapSpeed.addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      slapSpeedMultiplier = v;
      slapSpeedVal.textContent = `${v.toFixed(2)}×`;
    });
  }

  // Apply local background override (managed in code, no UI)
  if (LOCAL_BACKGROUND_URL) {
    document.body.style.setProperty('--custom-bg', `url("${LOCAL_BACKGROUND_URL}")`);
    // When using an explicit image file, don't tile it — fit it to the viewport.
    document.body.style.setProperty('--custom-bg-repeat', 'no-repeat');
    document.body.style.setProperty('--custom-bg-size', 'cover');
  }

  // Main actions (click + touch for mobile)
  function handlePlayClick(e){
    if (e.type === 'click' && playBtn.__justTouched) { playBtn.__justTouched = false; return; }
    onPlay();
  }
  function handleSlapClick(e){
    if (e.type === 'click' && slapBtn.__justTouched) { slapBtn.__justTouched = false; return; }
    onSlap();
  }

  playBtn.addEventListener("click", handlePlayClick);
  slapBtn.addEventListener("click", handleSlapClick);

  // touchstart gives snappier response on mobile; guard against the following click
  playBtn.addEventListener("touchstart", (e) => { e.preventDefault(); playBtn.__justTouched = true; handlePlayClick(e); }, { passive: false });
  slapBtn.addEventListener("touchstart", (e) => { e.preventDefault(); slapBtn.__justTouched = true; handleSlapClick(e); }, { passive: false });

  // Keyboard controls: Space = slap, Shift = play (ignore repeats and inputs)
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.repeat) return;

    if (e.code === "Space") {
      e.preventDefault();
      onSlap();
      return;
    }

    // Arrow keys (Up / Down / Left / Right) also trigger Play
    if (
      e.code === "ArrowUp" ||
      e.code === "ArrowDown" ||
      e.code === "ArrowLeft" ||
      e.code === "ArrowRight"
    ) {
      onPlay();
      return;
    }
  });

  // Initial
  startGame();
});
