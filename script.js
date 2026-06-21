const LEVELS = [
  { name: "First Footsteps", pairs: 3, timeGoal: 30 },
  { name: "Whispering Reeds", pairs: 4, timeGoal: 42 },
  { name: "Moonlit Pond", pairs: 5, timeGoal: 58 },
  { name: "Fernwood Path", pairs: 6, timeGoal: 75 },
  { name: "Mossy Hollow", pairs: 7, timeGoal: 90 },
  { name: "Firefly Grove", pairs: 8, timeGoal: 105 },
  { name: "Cricket Crossing", pairs: 9, timeGoal: 125 },
  { name: "Moonbeam Marsh", pairs: 10, timeGoal: 145 },
  { name: "Echoing Caves", pairs: 10, timeGoal: 135 },
  { name: "Starlight Canopy", pairs: 11, timeGoal: 165 },
  { name: "Ancient Wilds", pairs: 12, timeGoal: 185 },
  { name: "Midnight Chorus", pairs: 12, timeGoal: 165 },
];

const SOUND_NAMES = [
  "Chick",
  "Owl",
  "Frog",
  "Bee",
  "Cricket",
  "Duck",
  "Kitten",
  "Gecko",
  "Songbird",
  "Woodpecker",
  "Wolf Pup",
  "Dolphin",
];

const dom = {
  grid: document.querySelector("#soundGrid"),
  levelNumber: document.querySelector("#levelNumber"),
  levelTotal: document.querySelector("#levelTotal"),
  levelName: document.querySelector("#levelName"),
  score: document.querySelector("#score"),
  streak: document.querySelector("#streak"),
  timer: document.querySelector("#timer"),
  progress: document.querySelector("#progressFill"),
  status: document.querySelector("#gameStatus"),
  statusText: document.querySelector("#statusText"),
  bestScore: document.querySelector("#bestScore"),
  soundButton: document.querySelector("#soundButton"),
  helpButton: document.querySelector("#helpButton"),
  restartButton: document.querySelector("#restartButton"),
  introModal: document.querySelector("#introModal"),
  introClose: document.querySelector("#introClose"),
  startButton: document.querySelector("#startButton"),
  levelModal: document.querySelector("#levelModal"),
  resultKicker: document.querySelector("#resultKicker"),
  resultTitle: document.querySelector("#resultTitle"),
  resultMessage: document.querySelector("#resultMessage"),
  resultTime: document.querySelector("#resultTime"),
  resultMistakes: document.querySelector("#resultMistakes"),
  resultPoints: document.querySelector("#resultPoints"),
  starRow: document.querySelector("#starRow"),
  nextButton: document.querySelector("#nextButton"),
  toast: document.querySelector("#toast"),
  confetti: document.querySelector("#confettiCanvas"),
};

const game = {
  level: 0,
  score: 0,
  levelStartScore: 0,
  streak: 0,
  mistakes: 0,
  matchedPairs: 0,
  firstTile: null,
  locked: false,
  started: false,
  muted: false,
  levelStartedAt: 0,
  elapsedBeforePause: 0,
  timerId: null,
  audio: null,
  masterGain: null,
  audioBusyUntil: 0,
};

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = String(safeSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function getElapsed() {
  if (!game.levelStartedAt) return game.elapsedBeforePause;
  return game.elapsedBeforePause + (Date.now() - game.levelStartedAt) / 1000;
}

function updateTimer() {
  dom.timer.textContent = formatTime(getElapsed());
}

function startTimer() {
  if (game.timerId) return;
  game.levelStartedAt = Date.now();
  game.timerId = window.setInterval(updateTimer, 250);
}

function stopTimer() {
  if (game.timerId) {
    window.clearInterval(game.timerId);
    game.timerId = null;
  }
  if (game.levelStartedAt) {
    game.elapsedBeforePause += (Date.now() - game.levelStartedAt) / 1000;
    game.levelStartedAt = 0;
  }
  updateTimer();
}

function resetTimer() {
  if (game.timerId) window.clearInterval(game.timerId);
  game.timerId = null;
  game.levelStartedAt = 0;
  game.elapsedBeforePause = 0;
  updateTimer();
}

function initAudio() {
  if (game.audio) {
    if (game.audio.state === "suspended") game.audio.resume();
    return;
  }

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    showToast("This browser cannot play the meadow sounds.");
    return;
  }

  game.audio = new AudioContext();
  game.masterGain = game.audio.createGain();
  game.masterGain.gain.value = game.muted ? 0 : 0.72;
  game.masterGain.connect(game.audio.destination);
}

function tone({
  at,
  duration,
  frequency,
  endFrequency = frequency,
  type = "sine",
  volume = 0.15,
  attack = 0.015,
  detune = 0,
}) {
  const oscillator = game.audio.createOscillator();
  const gain = game.audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, at);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), at + duration);
  oscillator.detune.value = detune;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(gain);
  gain.connect(game.masterGain);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.03);
}

function noise({ at, duration, volume = 0.1, filterFrequency = 1000, filterType = "bandpass" }) {
  const frameCount = Math.floor(game.audio.sampleRate * duration);
  const buffer = game.audio.createBuffer(1, frameCount, game.audio.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < frameCount; index += 1) {
    channel[index] = Math.random() * 2 - 1;
  }

  const source = game.audio.createBufferSource();
  const filter = game.audio.createBiquadFilter();
  const gain = game.audio.createGain();
  source.buffer = buffer;
  filter.type = filterType;
  filter.frequency.value = filterFrequency;
  filter.Q.value = 4;
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(game.masterGain);
  source.start(at);
}

function playCreatureSound(soundId) {
  if (game.muted) return 650;
  initAudio();
  if (!game.audio) return 650;

  const now = game.audio.currentTime + 0.02;

  switch (soundId) {
    case 0: // bright chick chirp
      tone({ at: now, duration: 0.11, frequency: 1500, endFrequency: 2300, type: "sine", volume: 0.13 });
      tone({ at: now + 0.14, duration: 0.13, frequency: 1700, endFrequency: 2700, type: "sine", volume: 0.12 });
      tone({ at: now + 0.31, duration: 0.1, frequency: 1900, endFrequency: 2450, type: "sine", volume: 0.1 });
      return 470;
    case 1: // owl
      tone({ at: now, duration: 0.34, frequency: 310, endFrequency: 260, type: "sine", volume: 0.2 });
      tone({ at: now + 0.36, duration: 0.42, frequency: 280, endFrequency: 220, type: "sine", volume: 0.18 });
      tone({ at: now + 0.36, duration: 0.4, frequency: 560, endFrequency: 440, type: "sine", volume: 0.035 });
      return 850;
    case 2: // frog
      tone({ at: now, duration: 0.25, frequency: 145, endFrequency: 105, type: "sawtooth", volume: 0.1 });
      tone({ at: now + 0.08, duration: 0.27, frequency: 190, endFrequency: 115, type: "square", volume: 0.045 });
      tone({ at: now + 0.38, duration: 0.22, frequency: 125, endFrequency: 90, type: "sawtooth", volume: 0.08 });
      return 680;
    case 3: // bee
      for (let step = 0; step < 8; step += 1) {
        tone({
          at: now + step * 0.06,
          duration: 0.1,
          frequency: step % 2 ? 155 : 185,
          endFrequency: step % 2 ? 185 : 155,
          type: "sawtooth",
          volume: 0.035,
        });
      }
      return 590;
    case 4: // cricket
      for (let group = 0; group < 3; group += 1) {
        for (let pulse = 0; pulse < 3; pulse += 1) {
          tone({
            at: now + group * 0.22 + pulse * 0.045,
            duration: 0.035,
            frequency: 3500,
            endFrequency: 3200,
            type: "sine",
            volume: 0.07,
            attack: 0.005,
          });
        }
      }
      return 690;
    case 5: // duck
      noise({ at: now, duration: 0.16, volume: 0.12, filterFrequency: 850 });
      tone({ at: now, duration: 0.18, frequency: 520, endFrequency: 270, type: "square", volume: 0.055 });
      noise({ at: now + 0.23, duration: 0.13, volume: 0.09, filterFrequency: 760 });
      tone({ at: now + 0.23, duration: 0.15, frequency: 460, endFrequency: 250, type: "square", volume: 0.045 });
      return 450;
    case 6: // kitten
      tone({ at: now, duration: 0.5, frequency: 420, endFrequency: 720, type: "sine", volume: 0.11 });
      tone({ at: now + 0.12, duration: 0.44, frequency: 840, endFrequency: 500, type: "triangle", volume: 0.055 });
      return 630;
    case 7: // gecko
      for (let step = 0; step < 4; step += 1) {
        tone({
          at: now + step * 0.14,
          duration: 0.08,
          frequency: 720 + step * 80,
          endFrequency: 1050 + step * 70,
          type: "triangle",
          volume: 0.1,
          attack: 0.008,
        });
      }
      return 580;
    case 8: // songbird
      [980, 1320, 1160, 1680, 1420].forEach((frequency, step) => {
        tone({
          at: now + step * 0.105,
          duration: 0.09,
          frequency,
          endFrequency: frequency * 1.22,
          type: "sine",
          volume: 0.085,
          attack: 0.008,
        });
      });
      return 610;
    case 9: // woodpecker
      for (let step = 0; step < 7; step += 1) {
        noise({
          at: now + step * 0.055,
          duration: 0.025,
          volume: 0.15,
          filterFrequency: 1250,
        });
        tone({
          at: now + step * 0.055,
          duration: 0.025,
          frequency: 210,
          endFrequency: 150,
          type: "square",
          volume: 0.045,
          attack: 0.003,
        });
      }
      return 480;
    case 10: // wolf pup
      tone({ at: now, duration: 0.78, frequency: 250, endFrequency: 520, type: "sine", volume: 0.12 });
      tone({ at: now + 0.08, duration: 0.74, frequency: 500, endFrequency: 1040, type: "triangle", volume: 0.035 });
      tone({ at: now + 0.42, duration: 0.48, frequency: 310, endFrequency: 430, type: "sine", volume: 0.055 });
      return 980;
    case 11: // dolphin
      [1200, 1750, 1450, 2200].forEach((frequency, step) => {
        tone({
          at: now + step * 0.13,
          duration: 0.1,
          frequency,
          endFrequency: frequency * 1.45,
          type: "sine",
          volume: 0.1,
          attack: 0.006,
        });
      });
      return 620;
    default:
      return 650;
  }
}

function createTile(soundId, index) {
  const button = document.createElement("button");
  button.className = "sound-tile";
  button.type = "button";
  button.dataset.soundId = soundId;
  button.style.setProperty("--delay", `${index * 35}ms`);
  button.setAttribute("aria-label", `Sound tile ${index + 1}`);
  button.innerHTML = `
    <span class="tile-index">${String(index + 1).padStart(2, "0")}</span>
    <span class="tile-sound" aria-hidden="true">
      <span></span><span></span><span></span><span></span><span></span>
    </span>
    <span class="tile-hint">tap to listen</span>
  `;
  button.addEventListener("click", () => selectTile(button));
  return button;
}

function buildLevel() {
  const level = LEVELS[game.level];
  const soundIds = shuffle(SOUND_NAMES.map((_, index) => index)).slice(0, level.pairs);
  const deck = shuffle(soundIds.flatMap((soundId) => [soundId, soundId]));

  game.levelStartScore = game.score;
  game.streak = 0;
  game.mistakes = 0;
  game.matchedPairs = 0;
  game.firstTile = null;
  game.locked = false;
  game.audioBusyUntil = 0;
  resetTimer();

  dom.levelNumber.textContent = game.level + 1;
  dom.levelTotal.textContent = LEVELS.length;
  dom.levelName.textContent = level.name;
  dom.streak.textContent = "0";
  dom.timer.textContent = "0:00";
  dom.progress.style.width = "0%";
  setStatus("Pick any tile to hear its sound", "idle");

  const columns = level.pairs <= 3 ? 3 : level.pairs <= 8 ? 4 : level.pairs <= 10 ? 5 : 6;
  const mobileColumns = level.pairs <= 3 ? 3 : 4;
  dom.grid.classList.toggle("is-large", columns >= 5);
  dom.grid.classList.toggle("is-dense", columns >= 6);
  dom.grid.style.setProperty("--columns", columns);
  dom.grid.style.setProperty("--mobile-columns", mobileColumns);
  dom.grid.replaceChildren(...deck.map(createTile));
  updateScore();
}

function setStatus(message, type = "idle") {
  dom.status.classList.toggle("is-success", type === "success");
  dom.status.classList.toggle("is-miss", type === "miss");
  dom.statusText.textContent = message;
}

function selectTile(tile) {
  if (game.locked || tile.classList.contains("is-matched")) return;
  if (Date.now() < game.audioBusyUntil) {
    setStatus("Let the call finish, then choose", "idle");
    return;
  }
  if (tile === game.firstTile) {
    tile.classList.remove("is-playing");
    window.requestAnimationFrame(() => tile.classList.add("is-playing"));
    const replayDuration = playCreatureSound(Number(tile.dataset.soundId));
    game.audioBusyUntil = Date.now() + replayDuration;
    setStatus("Same tile—choose a different one for its echo", "idle");
    return;
  }

  if (!game.started) {
    game.started = true;
    startTimer();
  } else if (!game.timerId) {
    startTimer();
  }

  initAudio();
  const duration = playCreatureSound(Number(tile.dataset.soundId));
  game.audioBusyUntil = Date.now() + duration;
  tile.classList.add("is-playing");
  tile.querySelector(".tile-hint").textContent = "listening";

  if (!game.firstTile) {
    game.firstTile = tile;
    setStatus("Now find the exact same call", "idle");
    return;
  }

  game.locked = true;
  const first = game.firstTile;
  const isMatch = first.dataset.soundId === tile.dataset.soundId;
  window.setTimeout(() => resolvePair(first, tile, isMatch), Math.max(520, duration));
}

function resolvePair(first, second, isMatch) {
  first.classList.remove("is-playing");
  second.classList.remove("is-playing");

  if (isMatch) {
    game.streak += 1;
    game.matchedPairs += 1;
    const speedBonus = Math.max(0, 50 - Math.floor(getElapsed() / 3));
    const earned = 100 + game.streak * 25 + speedBonus;
    game.score += earned;

    first.classList.add("is-matched");
    second.classList.add("is-matched");
    first.setAttribute("aria-hidden", "true");
    second.setAttribute("aria-hidden", "true");
    dom.streak.textContent = game.streak;
    dom.progress.style.width = `${(game.matchedPairs / LEVELS[game.level].pairs) * 100}%`;
    setStatus(`Echo found! +${earned} points`, "success");
    pulseScore();
    vibrate([25, 35, 25]);
  } else {
    game.streak = 0;
    game.mistakes += 1;
    game.score = Math.max(0, game.score - 15);
    dom.streak.textContent = "0";
    first.classList.add("is-wrong");
    second.classList.add("is-wrong");
    first.querySelector(".tile-hint").textContent = "tap to listen";
    second.querySelector(".tile-hint").textContent = "tap to listen";
    window.setTimeout(() => {
      first.classList.remove("is-wrong");
      second.classList.remove("is-wrong");
    }, 390);
    setStatus("Not quite—listen for the tiny differences", "miss");
    vibrate(45);
  }

  updateScore();
  game.firstTile = null;
  game.locked = false;

  if (game.matchedPairs === LEVELS[game.level].pairs) {
    stopTimer();
    window.setTimeout(completeLevel, 760);
  } else {
    window.setTimeout(() => {
      if (!game.firstTile && !game.locked) setStatus("Pick another sound", "idle");
    }, 1250);
  }
}

function completeLevel() {
  const level = LEVELS[game.level];
  const elapsed = getElapsed();
  const timeBonus = Math.max(0, Math.round((level.timeGoal - elapsed) * 8));
  const cleanBonus = Math.max(0, 250 - game.mistakes * 40);
  game.score += timeBonus + cleanBonus;
  updateScore();

  const stars = game.mistakes === 0 && elapsed <= level.timeGoal ? 3 : game.mistakes <= 2 ? 2 : 1;
  const levelPoints = game.score - game.levelStartScore;
  dom.resultKicker.textContent = game.level === LEVELS.length - 1 ? "Meadow complete" : "Trail complete";
  dom.resultTitle.textContent = game.level === LEVELS.length - 1 ? "Master listener!" : ["Sharp ears!", "Beautifully heard!", "Echo expert!"][Math.floor(Math.random() * 3)];
  dom.resultMessage.textContent =
    game.level === LEVELS.length - 1
      ? "The whole midnight chorus is singing together again."
      : `Every creature on ${level.name} found its echo.`;
  dom.resultTime.textContent = formatTime(elapsed);
  dom.resultMistakes.textContent = game.mistakes;
  dom.resultPoints.textContent = levelPoints.toLocaleString();
  [...dom.starRow.children].forEach((star, index) => star.classList.toggle("is-earned", index < stars));
  dom.nextButton.firstChild.textContent = game.level === LEVELS.length - 1 ? "Play again " : "Next trail ";
  dom.levelModal.showModal();
  launchConfetti();
}

function nextLevel() {
  dom.levelModal.close();
  if (game.level === LEVELS.length - 1) {
    game.level = 0;
    game.score = 0;
    game.started = false;
  } else {
    game.level += 1;
  }
  buildLevel();
  window.setTimeout(() => dom.grid.querySelector(".sound-tile")?.focus({ preventScroll: true }), 300);
}

function updateScore() {
  dom.score.textContent = game.score.toLocaleString();
  const savedBest = Number(localStorage.getItem("echoMeadowBest") || 0);
  if (game.score > savedBest) {
    localStorage.setItem("echoMeadowBest", String(game.score));
    dom.bestScore.textContent = game.score.toLocaleString();
  } else {
    dom.bestScore.textContent = savedBest.toLocaleString();
  }
}

function pulseScore() {
  dom.score.animate(
    [
      { transform: "scale(1)", color: "var(--ink)" },
      { transform: "scale(1.2)", color: "var(--lime)" },
      { transform: "scale(1)", color: "var(--ink)" },
    ],
    { duration: 380, easing: "ease-out" },
  );
}

function vibrate(pattern) {
  if ("vibrate" in navigator) navigator.vibrate(pattern);
}

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add("is-visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => dom.toast.classList.remove("is-visible"), 2100);
}

function toggleMute() {
  game.muted = !game.muted;
  dom.soundButton.setAttribute("aria-pressed", String(game.muted));
  dom.soundButton.setAttribute("aria-label", game.muted ? "Unmute game sounds" : "Mute game sounds");
  if (game.masterGain) {
    game.masterGain.gain.setTargetAtTime(game.muted ? 0 : 0.72, game.audio.currentTime, 0.03);
  }
  showToast(game.muted ? "Sounds muted" : "Sounds on");
}

function restartLevel() {
  const hadProgress = game.matchedPairs > 0 || game.firstTile;
  game.score = game.levelStartScore;
  game.started = false;
  buildLevel();
  showToast(hadProgress ? "Trail restarted" : "Sounds reshuffled");
}

function launchConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = dom.confetti;
  const context = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  context.scale(ratio, ratio);

  const colors = ["#c8f36b", "#8a7ef0", "#ff8e74", "#f6f4ec"];
  const pieces = Array.from({ length: 85 }, () => ({
    x: window.innerWidth / 2 + (Math.random() - 0.5) * 100,
    y: window.innerHeight * 0.38,
    vx: (Math.random() - 0.5) * 10,
    vy: -Math.random() * 8 - 3,
    size: Math.random() * 5 + 3,
    color: colors[Math.floor(Math.random() * colors.length)],
    rotation: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.25,
    gravity: 0.18 + Math.random() * 0.08,
    life: 1,
  }));

  const startedAt = performance.now();
  function draw(now) {
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    pieces.forEach((piece) => {
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.vy += piece.gravity;
      piece.vx *= 0.992;
      piece.rotation += piece.spin;
      piece.life = Math.max(0, 1 - (now - startedAt) / 1800);
      context.save();
      context.globalAlpha = piece.life;
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.55);
      context.restore();
    });
    if (now - startedAt < 1800) requestAnimationFrame(draw);
    else context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
  requestAnimationFrame(draw);
}

dom.startButton.addEventListener("click", () => {
  initAudio();
  dom.introModal.close();
  game.started = true;
  startTimer();
  dom.grid.querySelector(".sound-tile")?.focus({ preventScroll: true });
});

dom.introClose.addEventListener("click", () => dom.introModal.close());
dom.helpButton.addEventListener("click", () => {
  stopTimer();
  dom.introModal.showModal();
});
dom.soundButton.addEventListener("click", toggleMute);
dom.restartButton.addEventListener("click", restartLevel);
dom.nextButton.addEventListener("click", nextLevel);

dom.introModal.addEventListener("close", () => {
  if (!game.started) {
    game.started = true;
  }
  if (game.matchedPairs < LEVELS[game.level].pairs && !dom.levelModal.open) startTimer();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopTimer();
  } else if (game.started && game.matchedPairs < LEVELS[game.level].pairs && !dom.levelModal.open) {
    startTimer();
  }
});

buildLevel();
window.setTimeout(() => dom.introModal.showModal(), 350);
