/**
 * ARCADE AI - Cyber Snake Game Engine
 * Features: 20x20 grid, smooth interpolation, input queue, 180-deg reversal block,
 * golden bonus food, screen shake, tactile D-Pad, swipe gestures & safe food spawning.
 */

const SnakeGame = (() => {
  const GRID_SIZE = 20;
  let canvas, ctx;
  let animationFrameId = null;

  // Game State
  let snake = []; // [{x, y}] head is snake[0]
  let prevSnake = []; // For rendering interpolation
  let dir = { x: 1, y: 0 }; // Current movement direction
  let nextDir = { x: 1, y: 0 };
  let inputQueue = []; // Queued directional inputs
  let food = { x: 15, y: 10 };
  let bonusFood = null; // { x, y, timeLeft, totalTime }
  let foodCount = 0;
  let score = 0;
  let highScore = 0;
  let level = 1;
  let isRunning = false;
  let isPaused = false;
  let isDying = false;
  let deathProgress = 0; // 0 to 1 for disintegration animation

  // Timing
  let lastTickTime = 0;
  let stepInterval = 140; // Base speed (ms)
  let lastFrameTime = 0;

  // DOM elements
  let mountPoint, container;
  let scoreEl, highScoreEl, levelEl;

  // Touch controls state
  let touchStartX = 0;
  let touchStartY = 0;

  // Initialize UI and Game
  const mount = () => {
    mountPoint = document.getElementById('snake-mount-point');
    if (!mountPoint) return;

    highScore = Storage.getSnakeHighScore();

    mountPoint.innerHTML = `
      <div class="snake-container" id="snake-container">
        <!-- HUD -->
        <div class="snake-hud">
          <div class="snake-hud-item">
            <span class="snake-hud-label">Score</span>
            <span class="snake-hud-val score-val" id="snake-hud-score">0</span>
          </div>
          <div class="snake-hud-item">
            <span class="snake-hud-label">Level</span>
            <span class="snake-hud-val" id="snake-hud-level">1</span>
          </div>
          <div class="snake-hud-item">
            <span class="snake-hud-label">Best</span>
            <span class="snake-hud-val bonus-val" id="snake-hud-best">${highScore}</span>
          </div>
        </div>

        <!-- Canvas Frame -->
        <div class="snake-board-frame" id="snake-frame">
          <canvas id="snake-canvas"></canvas>
        </div>

        <!-- Virtual D-Pad -->
        <div class="snake-dpad-container" id="snake-dpad">
          <button class="dpad-btn dpad-up" data-dir="up" aria-label="Move Up">
            <svg viewBox="0 0 24 24"><path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z"/></svg>
          </button>
          <button class="dpad-btn dpad-left" data-dir="left" aria-label="Move Left">
            <svg viewBox="0 0 24 24"><path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z"/></svg>
          </button>
          <button class="dpad-btn dpad-right" data-dir="right" aria-label="Move Right">
            <svg viewBox="0 0 24 24"><path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z"/></svg>
          </button>
          <button class="dpad-btn dpad-down" data-dir="down" aria-label="Move Down">
            <svg viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>
          </button>
        </div>
      </div>
    `;

    container = document.getElementById('snake-container');
    scoreEl = document.getElementById('snake-hud-score');
    highScoreEl = document.getElementById('snake-hud-best');
    levelEl = document.getElementById('snake-hud-level');
    canvas = document.getElementById('snake-canvas');
    ctx = canvas.getContext('2d');

    // DPad visibility preference
    const dpadEl = document.getElementById('snake-dpad');
    if (dpadEl && !Storage.getSnakeDpad()) {
      dpadEl.style.display = 'none';
    }

    setupCanvasSize();
    window.addEventListener('resize', setupCanvasSize);
    setupControls();
  };

  const setupCanvasSize = () => {
    if (!canvas || !container) return;
    const isMobile = window.innerWidth < 480;
    const maxDimension = isMobile
      ? Math.min(window.innerWidth - 32, window.innerHeight - 270)
      : Math.min(window.innerWidth - 64, window.innerHeight - 260, 520);

    const size = Math.max(280, Math.floor(maxDimension));
    const dpr = window.devicePixelRatio || 1;

    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);
    ctx.scale(dpr, dpr);
  };

  const setupControls = () => {
    // Keyboard Controls (Arrow keys & WASD)
    window.addEventListener('keydown', handleKeyDown);

    // Swipe Controls on Canvas & Container
    if (canvas) {
      canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
      canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
      canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    }

    // Virtual D-Pad Click / Touch
    document.querySelectorAll('.dpad-btn').forEach((btn) => {
      const dirName = btn.getAttribute('data-dir');
      const triggerDir = (e) => {
        e.preventDefault();
        AudioManager.playMove();
        handleDirectionInput(dirName);
      };
      btn.addEventListener('touchstart', triggerDir, { passive: false });
      btn.addEventListener('mousedown', triggerDir);
    });
  };

  const handleKeyDown = (e) => {
    if (!isRunning || isPaused || isDying) return;

    let dirName = null;
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        dirName = 'up';
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        dirName = 'down';
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        dirName = 'left';
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        dirName = 'right';
        break;
      case ' ':
        togglePause();
        e.preventDefault();
        return;
      default:
        return;
    }

    if (dirName) {
      e.preventDefault();
      handleDirectionInput(dirName);
    }
  };

  const handleTouchStart = (e) => {
    if (e.touches.length > 0) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  };

  const handleTouchEnd = (e) => {
    if (!isRunning || isPaused || isDying) return;
    if (e.changedTouches.length === 0) return;

    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) > 20) {
      // Meaningful swipe
      let dirName = null;
      if (absX > absY) {
        dirName = dx > 0 ? 'right' : 'left';
      } else {
        dirName = dy > 0 ? 'down' : 'up';
      }
      AudioManager.playMove();
      handleDirectionInput(dirName);
    }
  };

  // Safe direction queue with 180-degree reversal prevention
  const handleDirectionInput = (dirName) => {
    const vectors = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 }
    };

    const targetVector = vectors[dirName];
    if (!targetVector) return;

    // Check against the last queued direction (or current dir if queue empty)
    const lastDirection = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir;

    // Disallow 180-degree instant reversal (suicide)
    if (targetVector.x + lastDirection.x === 0 && targetVector.y + lastDirection.y === 0) {
      return;
    }

    // Buffer up to 3 rapid inputs so fast double-turns are never lost!
    if (inputQueue.length < 3) {
      inputQueue.push(targetVector);
    }
  };

  // Safe Food Spawning: never spawns on snake body or bonus food!
  const spawnFood = () => {
    const occupied = new Set();
    snake.forEach((seg) => occupied.add(`${seg.x},${seg.y}`));
    if (bonusFood) {
      occupied.add(`${bonusFood.x},${bonusFood.y}`);
    }

    const freeCells = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        if (!occupied.has(`${x},${y}`)) {
          freeCells.push({ x, y });
        }
      }
    }

    if (freeCells.length === 0) {
      // Victory: Grid completely filled!
      triggerWin();
      return;
    }

    const picked = freeCells[Math.floor(Math.random() * freeCells.length)];
    food = { x: picked.x, y: picked.y };
  };

  // Bonus Golden Star Food Spawning
  const spawnBonusFood = () => {
    const occupied = new Set();
    snake.forEach((seg) => occupied.add(`${seg.x},${seg.y}`));
    occupied.add(`${food.x},${food.y}`);

    const freeCells = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        if (!occupied.has(`${x},${y}`)) {
          freeCells.push({ x, y });
        }
      }
    }

    if (freeCells.length > 0) {
      const picked = freeCells[Math.floor(Math.random() * freeCells.length)];
      bonusFood = {
        x: picked.x,
        y: picked.y,
        timeLeft: 6000,
        totalTime: 6000
      };
    }
  };

  // Start / Reset New Game
  const resetGame = () => {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 }
    ];
    prevSnake = JSON.parse(JSON.stringify(snake));
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    inputQueue = [];
    score = 0;
    level = 1;
    foodCount = 0;
    bonusFood = null;
    stepInterval = 140;
    isDying = false;
    deathProgress = 0;
    isPaused = false;
    isRunning = true;
    lastTickTime = performance.now();

    updateHUD();
    spawnFood();
  };

  const updateHUD = () => {
    if (scoreEl) scoreEl.textContent = score;
    if (levelEl) levelEl.textContent = level;
    if (highScoreEl) highScoreEl.textContent = highScore;
  };

  // Main Logic Step
  const gameStep = () => {
    if (!isRunning || isPaused || isDying) return;

    // Dequeue next input if available
    if (inputQueue.length > 0) {
      dir = inputQueue.shift();
    }

    // Save previous snake positions for smooth rendering interpolation
    prevSnake = JSON.parse(JSON.stringify(snake));

    const head = snake[0];
    const newHead = { x: head.x + dir.x, y: head.y + dir.y };
    const wrapMode = Storage.getSnakeMode() === 'wrap';

    // Wall Collision Check
    if (wrapMode) {
      newHead.x = (newHead.x + GRID_SIZE) % GRID_SIZE;
      newHead.y = (newHead.y + GRID_SIZE) % GRID_SIZE;
    } else {
      if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
        triggerDeath('Crashed into the cyber barrier!');
        return;
      }
    }

    // Self Collision Check (ignore tail if tail is moving forward without eating)
    const eatingNormal = newHead.x === food.x && newHead.y === food.y;
    const eatingBonus = bonusFood && newHead.x === bonusFood.x && newHead.y === bonusFood.y;
    const willGrow = eatingNormal || eatingBonus;

    for (let i = 0; i < snake.length - (willGrow ? 0 : 1); i++) {
      if (snake[i].x === newHead.x && snake[i].y === newHead.y) {
        triggerDeath('Collided with your own tail!');
        return;
      }
    }

    // Move Snake
    snake.unshift(newHead);

    // Food Consumption
    if (eatingNormal) {
      AudioManager.playEat();
      score += 10;
      foodCount++;

      // Increase Speed & Level
      level = Math.floor(score / 50) + 1;
      stepInterval = Math.max(60, 140 - (level - 1) * 8);

      // Check High Score
      if (score > highScore) {
        highScore = score;
        Storage.setSnakeHighScore(score);
      }

      updateHUD();
      spawnFood();

      // Trigger Bonus Food every 5 foods
      if (foodCount % 5 === 0 && !bonusFood) {
        spawnBonusFood();
      }
    } else if (eatingBonus) {
      AudioManager.playBonus();
      const bonusPts = 50 * level;
      score += bonusPts;
      bonusFood = null;

      if (score > highScore) {
        highScore = score;
        Storage.setSnakeHighScore(score);
      }

      updateHUD();
    } else {
      // Normal step: remove tail segment
      snake.pop();
    }
  };

  // Death / Game Over Flow
  const triggerDeath = (reason) => {
    isDying = true;
    isRunning = false;
    AudioManager.playGameOver();

    // Trigger Screen Shake
    const frame = document.getElementById('snake-frame');
    if (frame) {
      frame.classList.add('snake-screen-shake');
      setTimeout(() => frame.classList.remove('snake-screen-shake'), 450);
    }

    // Start disintegration animation over 600ms
    const startDeath = performance.now();
    const deathDuration = 600;

    const animateDeath = (now) => {
      const elapsed = now - startDeath;
      deathProgress = Math.min(1, elapsed / deathDuration);
      render(1); // Force render with death effect

      if (deathProgress < 1) {
        requestAnimationFrame(animateDeath);
      } else {
        const isNewBest = score > 0 && Storage.setSnakeHighScore(score);
        App.showGameOverModal({
          title: 'DEFEAT',
          subtitle: reason,
          isNewBest,
          stats: [
            { label: 'Score', value: score },
            { label: 'Best', value: Math.max(score, highScore) },
            { label: 'Length', value: snake.length }
          ],
          onReplay: () => resetGame(),
          onMenu: () => Router.navigate('home')
        });
      }
    };

    requestAnimationFrame(animateDeath);
  };

  const triggerWin = () => {
    isRunning = false;
    AudioManager.playWin();
    const isNewBest = Storage.setSnakeHighScore(score);
    App.showGameOverModal({
      title: 'VICTORY!',
      subtitle: 'You mastered the cyber grid!',
      isNewBest,
      stats: [
        { label: 'Score', value: score },
        { label: 'Best', value: Math.max(score, highScore) },
        { label: 'Length', value: snake.length }
      ],
      onReplay: () => resetGame(),
      onMenu: () => Router.navigate('home')
    });
  };

  // Rendering with Smooth Interpolation
  const render = (interp) => {
    if (!ctx || !canvas) return;

    const width = parseFloat(canvas.style.width);
    const height = parseFloat(canvas.style.height);
    const cellSize = width / GRID_SIZE;

    ctx.clearRect(0, 0, width, height);

    // 1. Draw Grid Lines
    ctx.strokeStyle = '#0f3d30';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      const pos = Math.floor(i * cellSize);
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(width, pos);
      ctx.stroke();
    }

    // 2. Render Food (Pulsing Red Orb)
    if (food) {
      const fx = (food.x + 0.5) * cellSize;
      const fy = (food.y + 0.5) * cellSize;
      const pulse = Math.sin(performance.now() * 0.006) * 0.15 + 1;
      const foodRadius = (cellSize * 0.38) * pulse;

      // Glow halo
      const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, foodRadius * 2);
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.9)');
      grad.addColorStop(0.5, 'rgba(244, 63, 94, 0.4)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, foodRadius * 2, 0, Math.PI * 2);
      ctx.fill();

      // Core Orb
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(fx, fy, foodRadius, 0, Math.PI * 2);
      ctx.fill();

      // Specular highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx - foodRadius * 0.3, fy - foodRadius * 0.3, foodRadius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Render Golden Bonus Star (if active)
    if (bonusFood) {
      const bx = (bonusFood.x + 0.5) * cellSize;
      const by = (bonusFood.y + 0.5) * cellSize;
      const bonusRadius = cellSize * 0.45;
      const progress = Math.max(0, bonusFood.timeLeft / bonusFood.totalTime);

      // Countdown Ring Gauge
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, bonusRadius * 1.3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, bonusRadius * 1.3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();

      // Star / Golden Core
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(bx, by, bonusRadius * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Center sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, by, bonusRadius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Render Snake Body & Head
    if (snake.length > 0) {
      const count = snake.length;

      for (let i = count - 1; i >= 0; i--) {
        const curr = snake[i];
        const prev = prevSnake[i] || curr;

        // Smooth position interpolation
        // If wrapped around edge, skip interpolation for that step
        const isWrapped = Math.abs(curr.x - prev.x) > 1 || Math.abs(curr.y - prev.y) > 1;
        const curInterp = isWrapped ? 1 : interp;

        const ix = (prev.x + (curr.x - prev.x) * curInterp + 0.5) * cellSize;
        const iy = (prev.y + (curr.y - prev.y) * curInterp + 0.5) * cellSize;

        if (isDying) {
          // Disintegration effect: segments fade & shrink from tail to head
          const segProgress = Math.max(0, deathProgress * 1.5 - (count - 1 - i) / count);
          if (segProgress >= 1) continue;
          ctx.globalAlpha = 1 - segProgress;
          ctx.fillStyle = '#f43f5e'; // Flashes danger red on death
        } else {
          ctx.globalAlpha = 1;
          // Gradient from head (#22d3ee) to tail (#34d399)
          const ratio = i / Math.max(1, count - 1);
          ctx.fillStyle = i === 0 ? '#22d3ee' : interpolateColor('#22d3ee', '#34d399', ratio);
        }

        const segRadius = (cellSize * 0.44) * (1 - (i / count) * 0.15);

        // Draw rounded body segment
        ctx.beginPath();
        ctx.arc(ix, iy, segRadius, 0, Math.PI * 2);
        ctx.fill();

        // 5. Draw Expressive Snake Eyes on Head
        if (i === 0 && !isDying) {
          const eyeOffset = segRadius * 0.45;
          const eyeRadius = segRadius * 0.32;
          const pupilRadius = eyeRadius * 0.5;

          // Normal vector perpendicular to movement dir
          const perpX = -dir.y;
          const perpY = dir.x;

          const eye1X = ix + dir.x * (segRadius * 0.35) + perpX * eyeOffset;
          const eye1Y = iy + dir.y * (segRadius * 0.35) + perpY * eyeOffset;

          const eye2X = ix + dir.x * (segRadius * 0.35) - perpX * eyeOffset;
          const eye2Y = iy + dir.y * (segRadius * 0.35) - perpY * eyeOffset;

          // Eye whites
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(eye1X, eye1Y, eyeRadius, 0, Math.PI * 2);
          ctx.arc(eye2X, eye2Y, eyeRadius, 0, Math.PI * 2);
          ctx.fill();

          // Pupils looking in direction of travel
          ctx.fillStyle = '#070816';
          const pupilShift = eyeRadius * 0.3;
          ctx.beginPath();
          ctx.arc(eye1X + dir.x * pupilShift, eye1Y + dir.y * pupilShift, pupilRadius, 0, Math.PI * 2);
          ctx.arc(eye2X + dir.x * pupilShift, eye2Y + dir.y * pupilShift, pupilRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
    }
  };

  // Color Interpolation Helper
  const interpolateColor = (color1, color2, factor) => {
    const c1 = parseInt(color1.slice(1), 16);
    const c2 = parseInt(color2.slice(1), 16);
    const r1 = (c1 >> 16) & 255, g1 = (c1 >> 8) & 255, b1 = c1 & 255;
    const r2 = (c2 >> 16) & 255, g2 = (c2 >> 8) & 255, b2 = c2 & 255;
    const r = Math.round(r1 + (r2 - r1) * factor);
    const g = Math.round(g1 + (g2 - g1) * factor);
    const b = Math.round(b1 + (b2 - b1) * factor);
    return `rgb(${r}, ${g}, ${b})`;
  };

  // Animation Loop with delta time interpolation
  const loop = (timestamp) => {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const delta = timestamp - lastFrameTime;
    lastFrameTime = timestamp;

    if (isRunning && !isPaused && !isDying) {
      // Update Bonus Food Countdown
      if (bonusFood) {
        bonusFood.timeLeft -= delta;
        if (bonusFood.timeLeft <= 0) {
          bonusFood = null;
        }
      }

      // Check step interval
      if (timestamp - lastTickTime >= stepInterval) {
        lastTickTime = timestamp;
        gameStep();
      }

      const interp = Math.min(1, (timestamp - lastTickTime) / stepInterval);
      render(interp);
    } else if (!isDying) {
      render(1);
    }

    if (isRunning || isDying) {
      animationFrameId = requestAnimationFrame(loop);
    }
  };

  const pause = () => {
    isPaused = true;
  };

  const resume = () => {
    isPaused = false;
    lastTickTime = performance.now();
  };

  const togglePause = () => {
    if (isPaused) resume();
    else pause();
  };

  const restart = () => {
    resetGame();
  };

  const init = () => {
    mount();
    resetGame();
    cancelAnimationFrame(animationFrameId);
    lastFrameTime = performance.now();
    animationFrameId = requestAnimationFrame(loop);
  };

  const destroy = () => {
    isRunning = false;
    isPaused = false;
    cancelAnimationFrame(animationFrameId);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('resize', setupCanvasSize);
  };

  return {
    init,
    destroy,
    pause,
    resume,
    restart,
    // Testing and inspection hooks
    getState: () => ({
      snake,
      dir,
      food,
      score,
      highScore,
      isRunning,
      isPaused,
      isDying,
      gridSize: GRID_SIZE,
      inputQueue: [...inputQueue]
    }),
    testSetState: (newState) => {
      if (newState.snake) snake = JSON.parse(JSON.stringify(newState.snake));
      if (newState.dir) dir = { ...newState.dir };
      if (newState.food) food = { ...newState.food };
      if (newState.isRunning !== undefined) isRunning = newState.isRunning;
      if (newState.isPaused !== undefined) isPaused = newState.isPaused;
      if (newState.isDying !== undefined) isDying = newState.isDying;
      if (newState.score !== undefined) score = newState.score;
      if (newState.inputQueue) inputQueue = [...newState.inputQueue];
    },
    step: gameStep,
    handleInput: handleDirectionInput,
    spawnFoodDirect: spawnFood
  };
})();

if (window.Router) {
  Router.registerView('snake', () => {
    App.showRulesModal('snake', () => {
      SnakeGame.init();
    });
  }, () => {
    SnakeGame.destroy();
  });
}

if (typeof window !== 'undefined') {
  window.SnakeGame = SnakeGame;
}
