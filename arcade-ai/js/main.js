/**
 * ARCADE AI - Main Controller
 * Initializes Background FX, Confetti, 3D Tilt, Modals, Shared Controls & PWA
 */

const App = (() => {
  let bgCanvas, bgCtx, bgAnimationId;
  let confettiCanvas, confettiCtx, confettiAnimationId;
  let confettiParticles = [];
  let stars = [];
  let blobs = [];

  // ==========================================================================
  // 1. Background Animation (Drifting Blobs + Starfield)
  // ==========================================================================
  const initBackground = () => {
    bgCanvas = document.getElementById('bg-canvas');
    if (!bgCanvas) return;
    bgCtx = bgCanvas.getContext('2d');

    const resize = () => {
      bgCanvas.width = window.innerWidth;
      bgCanvas.height = window.innerHeight;
      createBackgroundElements();
    };

    window.addEventListener('resize', resize);
    resize();
    animateBackground();
  };

  const createBackgroundElements = () => {
    const isMobile = window.innerWidth < 768;
    const starCount = isMobile ? 35 : 70;
    stars = [];
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * bgCanvas.width,
        y: Math.random() * bgCanvas.height,
        radius: Math.random() * 1.5 + 0.5,
        alpha: Math.random() * 0.7 + 0.2,
        speed: Math.random() * 0.3 + 0.1
      });
    }

    // 3 large soft glowing drifting blobs
    blobs = [
      { x: bgCanvas.width * 0.2, y: bgCanvas.height * 0.25, r: 280, color: 'rgba(139, 92, 246, 0.12)', vx: 0.15, vy: 0.1 },
      { x: bgCanvas.width * 0.8, y: bgCanvas.height * 0.75, r: 320, color: 'rgba(34, 211, 238, 0.09)', vx: -0.12, vy: -0.15 },
      { x: bgCanvas.width * 0.5, y: bgCanvas.height * 0.5, r: 240, color: 'rgba(236, 72, 153, 0.08)', vx: 0.08, vy: -0.09 }
    ];
  };

  const animateBackground = () => {
    if (!bgCtx) return;
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

    // Render & Move Drifting Blobs
    blobs.forEach((blob) => {
      blob.x += blob.vx;
      blob.y += blob.vy;
      if (blob.x < -100 || blob.x > bgCanvas.width + 100) blob.vx *= -1;
      if (blob.y < -100 || blob.y > bgCanvas.height + 100) blob.vy *= -1;

      const grad = bgCtx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
      grad.addColorStop(0, blob.color);
      grad.addColorStop(1, 'transparent');
      bgCtx.fillStyle = grad;
      bgCtx.beginPath();
      bgCtx.arc(blob.x, blob.y, blob.r, 0, Math.PI * 2);
      bgCtx.fill();
    });

    // Render & Move Starfield
    stars.forEach((star) => {
      star.y -= star.speed;
      if (star.y < 0) {
        star.y = bgCanvas.height;
        star.x = Math.random() * bgCanvas.width;
      }
      bgCtx.fillStyle = `rgba(244, 246, 255, ${star.alpha})`;
      bgCtx.beginPath();
      bgCtx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      bgCtx.fill();
    });

    bgAnimationId = requestAnimationFrame(animateBackground);
  };

  // ==========================================================================
  // 2. Confetti Particle System
  // ==========================================================================
  const initConfetti = () => {
    confettiCanvas = document.getElementById('confetti-canvas');
    if (!confettiCanvas) return;
    confettiCtx = confettiCanvas.getContext('2d');

    const resize = () => {
      confettiCanvas.width = window.innerWidth;
      confettiCanvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize);
    resize();
  };

  const fireConfetti = (durationMs = 3000) => {
    if (!confettiCtx) return;
    const colors = ['#22d3ee', '#ec4899', '#8b5cf6', '#34d399', '#fbbf24', '#ffffff'];
    const particleCount = window.innerWidth < 600 ? 60 : 120;

    confettiParticles = [];
    for (let i = 0; i < particleCount; i++) {
      confettiParticles.push({
        x: confettiCanvas.width * (0.3 + Math.random() * 0.4),
        y: confettiCanvas.height * 0.45,
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 0.7) * 18,
        size: Math.random() * 8 + 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 12,
        alpha: 1,
        gravity: 0.35
      });
    }

    const startTime = performance.now();
    cancelAnimationFrame(confettiAnimationId);

    const updateConfetti = (now) => {
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      const elapsed = now - startTime;

      let alive = false;
      confettiParticles.forEach((p) => {
        p.x += p.vx;
        p.vy += p.gravity;
        p.y += p.vy;
        p.rotation += p.rotSpeed;
        p.vx *= 0.98;

        if (elapsed > durationMs - 1000) {
          p.alpha = Math.max(0, (durationMs - elapsed) / 1000);
        }

        if (p.alpha > 0.02 && p.y < confettiCanvas.height + 50) {
          alive = true;
          confettiCtx.save();
          confettiCtx.translate(p.x, p.y);
          confettiCtx.rotate((p.rotation * Math.PI) / 180);
          confettiCtx.fillStyle = p.color;
          confettiCtx.globalAlpha = p.alpha;
          confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          confettiCtx.restore();
        }
      });

      if (alive && elapsed < durationMs) {
        confettiAnimationId = requestAnimationFrame(updateConfetti);
      } else {
        confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      }
    };

    confettiAnimationId = requestAnimationFrame(updateConfetti);
  };

  // ==========================================================================
  // 3. 3D Tilt Card Effect on Desktop
  // ==========================================================================
  const initTiltCards = () => {
    // Only enable on devices supporting hover & non-touch pointer
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const cards = document.querySelectorAll('.game-card');
      cards.forEach((card) => {
        card.addEventListener('mousemove', (e) => {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const centerX = rect.width / 2;
          const centerY = rect.height / 2;
          const rotateX = ((y - centerY) / centerY) * -10;
          const rotateY = ((x - centerX) / centerX) * 10;
          card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        });

        card.addEventListener('mouseleave', () => {
          card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
        });
      });
    }
  };

  // ==========================================================================
  // 4. Modals Controller
  // ==========================================================================
  const openModal = (modalId) => {
    const el = document.getElementById(modalId);
    if (el) {
      el.classList.add('active');
    }
  };

  const closeModal = (modalId) => {
    const el = document.getElementById(modalId);
    if (el) {
      el.classList.remove('active');
    }
  };

  const closeAllModals = () => {
    document.querySelectorAll('.modal-overlay').forEach((m) => m.classList.remove('active'));
  };

  // Rules Modal Helper
  const showRulesModal = (gameId, onStart) => {
    if (Storage.isRulesDismissed(gameId)) {
      if (onStart) onStart();
      return;
    }

    const titleEl = document.getElementById('rules-game-title');
    const iconEl = document.getElementById('rules-game-icon');
    const bodyEl = document.getElementById('rules-modal-body');
    const chkDontShow = document.getElementById('chk-dont-show-rules');
    const startBtn = document.getElementById('btn-start-game-rules');

    chkDontShow.checked = false;

    const gameData = {
      snake: {
        title: 'Cyber Snake',
        icon: '🐍',
        rules: [
          'Collect red glowing energy orbs to lengthen your serpent and gain points.',
          'Grab golden bonus stars before they vanish for massive extra points.',
          'Avoid wall collisions (Classic) and never bite your own tail!'
        ],
        laptopControls: 'Arrow Keys or WASD',
        phoneControls: 'Swipe on Screen or Virtual D-Pad'
      },
      tictactoe: {
        title: 'Neon Tic-Tac-Toe',
        icon: '⭕',
        rules: [
          'You play as Cyan X and always take the first turn.',
          'AI plays as Neon Pink O with smart tactical response.',
          'Align 3 marks horizontally, vertically, or diagonally to win.',
          'Use the Hint button (up to 3 per game) to calculate the best move!'
        ],
        laptopControls: 'Mouse Click on Empty Tile',
        phoneControls: 'Tap on Empty Tile'
      },
      chess: {
        title: 'Arcade Chess',
        icon: '♟️',
        rules: [
          'Full official FIDE rules: Castling, En Passant, and Pawn Promotion.',
          'Choose your side (White, Black, or Random). Board flips if Black.',
          'Win by Checkmate or claim draws (Threefold, 50-move, Insufficient Material).',
          'Intelligent AI runs smoothly on a background Web Worker.'
        ],
        laptopControls: 'Click piece then target, or Drag & Drop',
        phoneControls: 'Tap piece then target, or Drag & Drop'
      }
    };

    const info = gameData[gameId] || gameData.snake;
    titleEl.textContent = info.title;
    iconEl.textContent = info.icon;

    bodyEl.innerHTML = `
      <div class="rules-section">
        ${info.rules.map((r) => `
          <div class="rules-item">
            <span class="rules-icon">✦</span>
            <div class="rules-text">${r}</div>
          </div>
        `).join('')}
      </div>
      <div class="controls-guide">
        <div class="control-item">
          <span class="control-label">Laptop / PC</span>
          <span class="control-val">${info.laptopControls}</span>
        </div>
        <div class="control-item">
          <span class="control-label">Mobile / Phone</span>
          <span class="control-val">${info.phoneControls}</span>
        </div>
      </div>
    `;

    openModal('modal-rules');

    const handleStart = () => {
      AudioManager.playClick();
      if (chkDontShow.checked) {
        Storage.setRulesDismissed(gameId, true);
      }
      closeModal('modal-rules');
      startBtn.removeEventListener('click', handleStart);
      if (onStart) onStart();
    };

    startBtn.onclick = handleStart;
  };

  // Game Over Modal Helper
  const showGameOverModal = ({ title, subtitle, isNewBest, stats, onReplay, onMenu }) => {
    const titleEl = document.getElementById('gameover-title');
    const subtitleEl = document.getElementById('gameover-subtitle');
    const bestBadgeEl = document.getElementById('gameover-celebration-badge');
    const statsBoxEl = document.getElementById('gameover-stats-box');
    const replayBtn = document.getElementById('btn-gameover-replay');
    const menuBtn = document.getElementById('btn-gameover-menu');

    titleEl.textContent = title || 'GAME OVER';
    subtitleEl.textContent = subtitle || '';
    bestBadgeEl.style.display = isNewBest ? 'block' : 'none';

    statsBoxEl.innerHTML = stats.map((s) => `
      <div class="stat-badge" style="min-width: 80px; padding: 0.5rem 0.85rem;">
        <span class="stat-label">${s.label}</span>
        <span class="stat-value" style="font-size: 1.3rem;">${s.value}</span>
      </div>
    `).join('');

    if (isNewBest) {
      fireConfetti(3500);
      AudioManager.playWin();
    }

    openModal('modal-gameover');

    replayBtn.onclick = () => {
      AudioManager.playClick();
      closeModal('modal-gameover');
      if (onReplay) onReplay();
    };

    menuBtn.onclick = () => {
      AudioManager.playClick();
      closeModal('modal-gameover');
      if (onMenu) onMenu();
      else Router.navigate('home');
    };
  };

  // ==========================================================================
  // 5. Update Home Screen Stats
  // ==========================================================================
  const updateHomeStats = () => {
    // Snake Best
    const snakeBest = Storage.getSnakeHighScore();
    const snakeBestEl = document.getElementById('home-snake-best');
    if (snakeBestEl) snakeBestEl.textContent = snakeBest;

    // Tic-Tac-Toe Wins
    const tttStats = Storage.getTicTacToeStats();
    const totalTttWins = (tttStats.easy?.wins || 0) + (tttStats.medium?.wins || 0) + (tttStats.hard?.wins || 0);
    const tttWinsEl = document.getElementById('home-ttt-wins');
    if (tttWinsEl) tttWinsEl.textContent = totalTttWins;

    // Chess Record
    const chessStats = Storage.getChessStats();
    let cWins = 0, cLosses = 0;
    ['beginner', 'medium', 'hard'].forEach((lvl) => {
      cWins += chessStats[lvl]?.wins || 0;
      cLosses += chessStats[lvl]?.losses || 0;
    });
    const chessRecordEl = document.getElementById('home-chess-record');
    if (chessRecordEl) chessRecordEl.textContent = `${cWins}W-${cLosses}L`;
  };

  // Update Sound Toggle UI in Header
  const updateSoundIcons = () => {
    const isMuted = !Storage.getSoundEnabled();
    const onIcon = document.getElementById('icon-sound-on');
    const offIcon = document.getElementById('icon-sound-off');
    if (onIcon && offIcon) {
      onIcon.style.display = isMuted ? 'none' : 'block';
      offIcon.style.display = isMuted ? 'block' : 'none';
    }

    const gameOnIcons = document.querySelectorAll('.game-sound-icon-on');
    const gameOffIcons = document.querySelectorAll('.game-sound-icon-off');
    gameOnIcons.forEach((el) => (el.style.display = isMuted ? 'none' : 'block'));
    gameOffIcons.forEach((el) => (el.style.display = isMuted ? 'block' : 'none'));

    const settingSound = document.getElementById('setting-sound-toggle');
    if (settingSound) settingSound.checked = !isMuted;
  };

  // ==========================================================================
  // 6. Setup Event Listeners & Modals
  // ==========================================================================
  const setupEventListeners = () => {
    // Sound Toggles
    const toggleAudio = () => {
      AudioManager.toggleSound();
      updateSoundIcons();
    };
    document.getElementById('btn-sound-toggle')?.addEventListener('click', toggleAudio);
    document.getElementById('btn-game-sound-toggle')?.addEventListener('click', toggleAudio);

    // Header Back Button
    document.getElementById('header-back-btn')?.addEventListener('click', () => {
      AudioManager.playClick();
      Router.navigate('home');
    });

    // Brand Logo Click
    document.getElementById('nav-brand')?.addEventListener('click', (e) => {
      e.preventDefault();
      AudioManager.playClick();
      Router.navigate('home');
    });

    // How to Play Modal
    document.getElementById('btn-how-to-play')?.addEventListener('click', () => {
      AudioManager.playClick();
      openModal('modal-help');
    });
    document.getElementById('btn-close-help')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-help');
    });
    document.getElementById('btn-help-ok')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-help');
    });

    // Settings Modal
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      AudioManager.playClick();
      syncSettingsForm();
      openModal('modal-settings');
    });
    document.getElementById('btn-close-settings')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-settings');
    });
    document.getElementById('btn-save-settings')?.addEventListener('click', () => {
      AudioManager.playClick();
      saveSettingsForm();
      closeModal('modal-settings');
    });

    // In-game Pause Button
    document.getElementById('btn-pause-game')?.addEventListener('click', () => {
      AudioManager.playClick();
      const currentView = Router.getCurrentView();
      if (currentView === 'snake' && window.SnakeGame?.pause) {
        window.SnakeGame.pause();
      }
      openModal('modal-pause');
    });

    document.getElementById('btn-pause-resume')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-pause');
      const currentView = Router.getCurrentView();
      if (currentView === 'snake' && window.SnakeGame?.resume) {
        window.SnakeGame.resume();
      }
    });

    document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-pause');
      const currentView = Router.getCurrentView();
      if (currentView === 'snake' && window.SnakeGame?.restart) {
        window.SnakeGame.restart();
      } else if (currentView === 'tictactoe' && window.TicTacToeGame?.restart) {
        window.TicTacToeGame.restart();
      } else if (currentView === 'chess' && window.ChessGame?.restart) {
        window.ChessGame.restart();
      }
    });

    document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-pause');
      syncSettingsForm();
      openModal('modal-settings');
    });

    document.getElementById('btn-pause-quit')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-pause');
      Router.navigate('home');
    });

    // Rules Modal Close X
    document.getElementById('btn-close-rules')?.addEventListener('click', () => {
      AudioManager.playClick();
      closeModal('modal-rules');
      Router.navigate('home');
    });

    // Reset All Stats
    document.getElementById('btn-reset-all-stats')?.addEventListener('click', () => {
      if (confirm('Reset all high scores, stats and records across all games?')) {
        Storage.set('snake_high_score', 0);
        Storage.resetTicTacToeStats();
        Storage.resetChessStats();
        updateHomeStats();
        AudioManager.playClick();
        alert('All statistics have been reset.');
      }
    });

    // Play Buttons on Home Cards
    document.querySelectorAll('.game-card').forEach((card) => {
      const game = card.getAttribute('data-game');
      const clickHandler = () => {
        AudioManager.playClick();
        Router.navigate(game);
      };
      card.addEventListener('click', clickHandler);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          clickHandler();
        }
      });
    });

    // Close Modals on backdrop click
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          // Do not close gameover or rules accidentally
          if (overlay.id === 'modal-settings' || overlay.id === 'modal-help') {
            closeModal(overlay.id);
          }
        }
      });
    });
  };

  const syncSettingsForm = () => {
    const sSound = document.getElementById('setting-sound-toggle');
    const sHaptics = document.getElementById('setting-haptics-toggle');
    const sWrap = document.getElementById('setting-snake-wrap');
    const sDpad = document.getElementById('setting-snake-dpad');
    const sTheme = document.getElementById('setting-chess-theme');

    if (sSound) sSound.checked = Storage.getSoundEnabled();
    if (sHaptics) sHaptics.checked = Storage.getHapticsEnabled();
    if (sWrap) sWrap.checked = Storage.getSnakeMode() === 'wrap';
    if (sDpad) sDpad.checked = Storage.getSnakeDpad();
    if (sTheme) sTheme.value = Storage.getChessTheme();
  };

  const saveSettingsForm = () => {
    const sSound = document.getElementById('setting-sound-toggle');
    const sHaptics = document.getElementById('setting-haptics-toggle');
    const sWrap = document.getElementById('setting-snake-wrap');
    const sDpad = document.getElementById('setting-snake-dpad');
    const sTheme = document.getElementById('setting-chess-theme');

    if (sSound) Storage.setSoundEnabled(sSound.checked);
    if (sHaptics) Storage.setHapticsEnabled(sHaptics.checked);
    if (sWrap) Storage.setSnakeMode(sWrap.checked ? 'wrap' : 'classic');
    if (sDpad) Storage.setSnakeDpad(sDpad.checked);
    if (sTheme) {
      Storage.setChessTheme(sTheme.value);
      if (window.ChessGame?.applyTheme) {
        window.ChessGame.applyTheme(sTheme.value);
      }
    }

    AudioManager.updateVolume();
    updateSoundIcons();
  };

  // ==========================================================================
  // 7. Service Worker Registration
  // ==========================================================================
  const registerServiceWorker = () => {
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch((err) => {
        console.warn('SW registration failed:', err);
      });
    }
  };

  // ==========================================================================
  // 8. Public Init
  // ==========================================================================
  const init = () => {
    initBackground();
    initConfetti();
    initTiltCards();
    setupEventListeners();
    updateHomeStats();
    updateSoundIcons();
    registerServiceWorker();

    // Register Home View Hooks
    Router.registerView('home', () => {
      updateHomeStats();
    }, null);

    // Initialize Router
    Router.init();
  };

  return {
    init,
    openModal,
    closeModal,
    closeAllModals,
    showRulesModal,
    showGameOverModal,
    fireConfetti,
    updateHomeStats
  };
})();

// DOM Ready Bootstrap
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

if (typeof window !== 'undefined') {
  window.App = App;
}
