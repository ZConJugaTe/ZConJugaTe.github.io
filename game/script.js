const stage = document.querySelector("#stage");
const runner = document.querySelector("#runner");
const message = document.querySelector("#message");
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const speedEl = document.querySelector("#speed");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");
const restartButton = document.querySelector("#restartButton");
const jumpTouch = document.querySelector("#jumpTouch");
const slideTouch = document.querySelector("#slideTouch");

const game = {
  running: false,
  paused: false,
  over: false,
  score: 0,
  best: Number(localStorage.getItem("runnerBest") || 0),
  speed: 330,
  lastTime: 0,
  spawnTimer: 0,
  spawnDelay: 1300,
  runnerY: 0,
  velocityY: 0,
  sliding: false,
  slideTimer: 0,
  obstacles: [],
};

bestEl.textContent = game.best;

function resetRunner() {
  game.runnerY = 0;
  game.velocityY = 0;
  game.sliding = false;
  game.slideTimer = 0;
  runner.style.transform = "";
  runner.classList.remove("is-sliding", "is-jumping");
}

function setMessage(title, text, visible = true) {
  message.innerHTML = `<strong>${title}</strong><span>${text}</span>`;
  message.classList.toggle("is-hidden", !visible);
}

function startGame() {
  clearObstacles();
  Object.assign(game, {
    running: true,
    paused: false,
    over: false,
    score: 0,
    speed: 330,
    lastTime: performance.now(),
    spawnTimer: 700,
    spawnDelay: 1200,
    obstacles: [],
  });
  resetRunner();
  startButton.disabled = true;
  pauseButton.disabled = false;
  pauseButton.textContent = "暂停";
  message.classList.add("is-hidden");
  updateHud();
  stage.focus();
  requestAnimationFrame(update);
}

function endGame() {
  game.running = false;
  game.paused = false;
  game.over = true;
  game.best = Math.max(game.best, Math.floor(game.score));
  localStorage.setItem("runnerBest", game.best);
  bestEl.textContent = game.best;
  startButton.disabled = true;
  pauseButton.disabled = true;
  pauseButton.textContent = "暂停";
  setMessage("游戏结束", `分数 ${Math.floor(game.score)} · 按空格或点击重新开始`);
}

function togglePause() {
  if (!game.running || game.over) return;
  game.paused = !game.paused;
  pauseButton.textContent = game.paused ? "继续" : "暂停";

  if (game.paused) {
    setMessage("已暂停", "点击继续或按 P 恢复游戏");
    return;
  }

  message.classList.add("is-hidden");
  game.lastTime = performance.now();
  stage.focus();
  requestAnimationFrame(update);
}

function jump() {
  if (!game.running || game.over) {
    startGame();
    return;
  }
  if (game.paused) return;
  if (game.runnerY === 0 && !game.sliding) {
    game.velocityY = 680;
    runner.classList.add("is-jumping");
  }
}

function startSlide() {
  if (!game.running || game.paused || game.runnerY > 0) return;
  game.sliding = true;
  game.slideTimer = 520;
  runner.classList.add("is-sliding");
}

function stopSlide() {
  if (!game.sliding) return;
  game.slideTimer = Math.min(game.slideTimer, 80);
}

function spawnObstacle() {
  const type = Math.random() > 0.48 ? "rock" : "gate";
  const el = document.createElement("div");
  el.className = `obstacle ${type}`;
  el.dataset.type = type;
  stage.appendChild(el);
  game.obstacles.push({
    el,
    type,
    x: stage.clientWidth + 48,
    passed: false,
  });
}

function clearObstacles() {
  game.obstacles.forEach((obstacle) => obstacle.el.remove());
  game.obstacles = [];
}

function update(now) {
  if (!game.running || game.paused) return;

  const dt = Math.min((now - game.lastTime) / 1000, 0.035);
  game.lastTime = now;
  game.score += dt * 16;
  game.speed += dt * 7;
  game.spawnTimer -= dt * 1000;

  if (game.spawnTimer <= 0) {
    spawnObstacle();
    game.spawnDelay = Math.max(720, 1280 - game.speed * 0.95);
    game.spawnTimer = game.spawnDelay + Math.random() * 430;
  }

  updateRunner(dt);
  updateObstacles(dt);
  updateHud();

  if (checkCollision()) {
    endGame();
    return;
  }

  requestAnimationFrame(update);
}

function updateRunner(dt) {
  if (game.runnerY > 0 || game.velocityY > 0) {
    game.velocityY -= 1780 * dt;
    game.runnerY = Math.max(0, game.runnerY + game.velocityY * dt);
    runner.style.transform = `translateY(${-game.runnerY}px)`;
  }

  if (game.runnerY === 0 && game.velocityY < 0) {
    game.velocityY = 0;
    runner.classList.remove("is-jumping");
    runner.style.transform = "";
  }

  if (game.sliding) {
    game.slideTimer -= dt * 1000;
    if (game.slideTimer <= 0) {
      game.sliding = false;
      runner.classList.remove("is-sliding");
    }
  }
}

function updateObstacles(dt) {
  for (const obstacle of game.obstacles) {
    obstacle.x -= game.speed * dt;
    obstacle.el.style.transform = `translateX(${obstacle.x}px)`;
    if (!obstacle.passed && obstacle.x < 72) {
      obstacle.passed = true;
      game.score += 8;
    }
  }

  game.obstacles = game.obstacles.filter((obstacle) => {
    if (obstacle.x < -120) {
      obstacle.el.remove();
      return false;
    }
    return true;
  });
}

function updateHud() {
  scoreEl.textContent = Math.floor(game.score);
  speedEl.textContent = `${(game.speed / 330).toFixed(1)}x`;
}

function checkCollision() {
  const runnerBox = shrinkRect(runner.getBoundingClientRect(), 7);
  return game.obstacles.some((obstacle) => {
    const obstacleBox = shrinkRect(obstacle.el.getBoundingClientRect(), obstacle.type === "gate" ? 6 : 5);
    if (obstacle.type === "gate" && game.sliding && intersects(runnerBox, obstacleBox)) {
      return false;
    }
    return intersects(runnerBox, obstacleBox);
  });
}

function shrinkRect(rect, amount) {
  return {
    left: rect.left + amount,
    right: rect.right - amount,
    top: rect.top + amount,
    bottom: rect.bottom - amount,
  };
}

function intersects(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function handleKeydown(event) {
  if (event.key === "ArrowUp" || event.key === " ") {
    event.preventDefault();
    if (game.over) {
      startGame();
    } else {
      jump();
    }
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    startSlide();
  }
  if (event.key.toLowerCase() === "p") {
    event.preventDefault();
    togglePause();
  }
}

function bindHoldButton(button, startAction, endAction) {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    startAction();
  });
  button.addEventListener("pointerup", (event) => {
    event.preventDefault();
    endAction();
  });
  button.addEventListener("pointercancel", endAction);
  button.addEventListener("lostpointercapture", endAction);
}

document.addEventListener("keydown", handleKeydown);
startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);
pauseButton.addEventListener("click", togglePause);
stage.addEventListener("pointerdown", jump);
bindHoldButton(jumpTouch, jump, () => {});
bindHoldButton(slideTouch, startSlide, stopSlide);
