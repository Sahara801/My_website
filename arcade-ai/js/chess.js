/**
 * ARCADE AI - Chess UI & Controller
 * Integrates Web Worker AI, Responsive 8x8 Board, Drag & Drop, Dual Tap Interaction,
 * Board Flip, Themes, Hint Arrow, Clocks, Captured Trays, Promotion Picker & Algebraic Notation.
 */

const ChessGame = (() => {
  let engine = null;
  let aiWorker = null;

  // Game Settings & State
  let playerColor = 'w'; // 'w', 'b', or 'random'
  let actualPlayerColor = 'w';
  let difficulty = 'hard'; // 'beginner', 'medium', 'hard'
  let timerMinutes = 0; // 0 (off), 5, 10, 15
  let whiteTimeLeft = 0;
  let blackTimeLeft = 0;
  let timerInterval = null;
  let isGameOver = false;
  let isAiThinking = false;
  let isFlipped = false;

  // Selection & Moves
  let selectedSquare = null;
  let legalMovesForSelected = [];
  let lastMove = null;
  let pendingPromoMove = null;

  // DOM elements
  let mountPoint, gridEl, moveListEl, promoModalEl;
  let wClockEl, bClockEl, wCapturedEl, bCapturedEl;
  let wLeadEl, bLeadEl, statusEl, arrowSvgEl;

  // Drag and Drop state
  let draggedSquare = null;
  let touchDragPiece = null;
  let touchStartPos = { x: 0, y: 0 };

  const initWorker = () => {
    if (aiWorker) {
      aiWorker.terminate();
      aiWorker = null;
    }

    try {
      aiWorker = new Worker('js/chess-ai.js');
      aiWorker.onmessage = (e) => {
        handleAiMoveResult(e.data);
      };
    } catch (err) {
      console.warn('Web Worker blocked or unsupported, using direct fallback:', err);
      aiWorker = null;
    }
  };

  const mount = () => {
    mountPoint = document.getElementById('chess-mount-point');
    if (!mountPoint) return;

    const theme = Storage.getChessTheme();

    mountPoint.innerHTML = `
      <div class="chess-container theme-${theme}" id="chess-main-container">
        <!-- Main Dual-Column Layout -->
        <div class="chess-main-layout">
          <!-- Board Column -->
          <div class="chess-board-column">
            <!-- Top Player Strip (Opponent / Black or White) -->
            <div class="chess-player-strip" id="top-player-strip">
              <div class="player-identity">
                <div class="player-avatar" id="top-avatar">🤖</div>
                <div>
                  <div class="player-name" id="top-name">Arcade AI</div>
                  <div class="player-tag" id="top-tag">Black</div>
                </div>
              </div>
              <!-- Top Captured Pieces & Material -->
              <div class="captured-pieces-tray" id="top-captured">
                <span class="material-lead" id="top-lead"></span>
              </div>
              <!-- Top Clock -->
              <div class="player-clock" id="top-clock">--:--</div>
            </div>

            <!-- Chess Board Viewport Frame -->
            <div class="chess-board-frame" id="chess-frame">
              <div class="chess-grid" id="chess-grid"></div>
              <!-- Hint SVG Arrow Overlay -->
              <svg class="chess-arrow-svg" id="chess-arrow-svg"></svg>
              <!-- Promotion Modal -->
              <div class="promo-modal-overlay" id="chess-promo-modal" style="display: none;">
                <div class="promo-card" id="chess-promo-card"></div>
              </div>
            </div>

            <!-- Bottom Player Strip (You / White or Black) -->
            <div class="chess-player-strip" id="bot-player-strip">
              <div class="player-identity">
                <div class="player-avatar" id="bot-avatar">👤</div>
                <div>
                  <div class="player-name" id="bot-name">Player</div>
                  <div class="player-tag" id="bot-tag">White</div>
                </div>
              </div>
              <!-- Bottom Captured Pieces & Material -->
              <div class="captured-pieces-tray" id="bot-captured">
                <span class="material-lead" id="bot-lead"></span>
              </div>
              <!-- Bottom Clock -->
              <div class="player-clock" id="bot-clock">--:--</div>
            </div>
          </div>

          <!-- Side Panel (Desktop Side / Mobile Below) -->
          <aside class="chess-panel">
            <div class="panel-header-row">
              <span class="panel-title">MATCH CONTROL</span>
              <span id="chess-status-badge" style="font-family: var(--font-display); font-size: 0.8rem; color: var(--accent-cyan); font-weight: 700;">
                WHITE TO MOVE
              </span>
            </div>

            <!-- AI Opponent Selector -->
            <div class="chess-difficulty-row">
              <span class="chess-diff-label">OPPONENT:</span>
              <div class="chess-diff-group">
                <button class="chess-diff-btn" data-diff="beginner" title="Casual play with cute blunders">🐣 Bob</button>
                <button class="chess-diff-btn" data-diff="medium" title="Clever & tactical fox">🦊 Pip</button>
                <button class="chess-diff-btn active" data-diff="hard" title="Master chess queen">👑 Nova</button>
              </div>
            </div>

            <!-- Move History List -->
            <div class="move-history-box" id="chess-move-list">
              <!-- Dynamically populated move rows -->
            </div>

            <!-- In-Game Action Buttons -->
            <div class="chess-buttons-grid">
              <button class="btn-chess" id="btn-chess-undo" title="Take back move">
                <svg viewBox="0 0 24 24"><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg>
                Undo
              </button>
              <button class="btn-chess" id="btn-chess-hint" title="Show optimal move">
                <svg viewBox="0 0 24 24"><path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z"/></svg>
                Hint
              </button>
              <button class="btn-chess" id="btn-chess-flip" title="Flip board perspective">
                <svg viewBox="0 0 24 24"><path d="M7.11 8.53L5.7 7.11C4.8 8.27 4.24 9.61 4.07 11h2.02c.14-.87.49-1.72 1.02-2.47zM6.09 13H4.07c.17 1.39.72 2.73 1.62 3.89l1.41-1.42c-.52-.75-.87-1.59-1.01-2.47zm1.01 5.32c1.16.9 2.51 1.44 3.9 1.61V17.9c-.87-.15-1.71-.49-2.46-1.03L7.1 18.32zM13 4.07V2.05c-1.39.17-2.74.72-3.9 1.62l1.41 1.41c.75-.53 1.6-.87 2.49-1.01zm4.89 3.04l1.42-1.41c-.9-1.16-2.25-1.7-3.64-1.88v2.02c.87.14 1.72.49 2.47 1.02zm1.04 3.89h2.02c-.18-1.39-.73-2.73-1.63-3.89l-1.41 1.42c.52.75.87 1.59 1.02 2.47zm-1.03 5.47l1.41 1.41c.9-1.16 1.45-2.5 1.62-3.88h-2.02c-.14.87-.49 1.71-1.01 2.47zM11 19.93v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.41-1.41c-.75.53-1.6.87-2.49 1zm0-15.86V2.05c-.34.04-.67.11-1 .2v2.05c.32-.08.66-.14 1-.17zm2 0c.34.03.68.09 1 .17V2.25c-.33-.09-.66-.16-1-.2v2.02z"/></svg>
                Flip
              </button>
              <button class="btn-chess" id="btn-chess-draw" title="Offer draw">
                <svg viewBox="0 0 24 24"><path d="M18 11.03c.52.01.99.3 1.22.76l.02.04c.31.62.2 1.37-.28 1.87l-3.48 3.58c-.37.38-.88.6-1.41.6h-3.14l-2.07 2.07c-.39.39-1.02.39-1.41 0-.39-.39-.39-1.02 0-1.41l2.48-2.49c.2-.2.46-.3.72-.3h3.42l3.07-3.15c.19-.2.24-.5.12-.75l-.02-.04c-.09-.18-.28-.3-.49-.3H8.5c-.55 0-1-.45-1-1s.45-1 1-1H18z"/></svg>
                Draw
              </button>
              <button class="btn-chess" id="btn-chess-resign" title="Resign game" style="color: var(--danger);">
                <svg viewBox="0 0 24 24"><path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z"/></svg>
                Resign
              </button>
              <button class="btn-chess" id="btn-chess-new" title="New game match">
                <svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
                New
              </button>
            </div>
          </aside>
        </div>
      </div>
    `;

    gridEl = document.getElementById('chess-grid');
    moveListEl = document.getElementById('chess-move-list');
    promoModalEl = document.getElementById('chess-promo-modal');
    arrowSvgEl = document.getElementById('chess-arrow-svg');
    statusEl = document.getElementById('chess-status-badge');
    wClockEl = document.getElementById('bot-clock');
    bClockEl = document.getElementById('top-clock');
    wCapturedEl = document.getElementById('bot-captured');
    bCapturedEl = document.getElementById('top-captured');
    wLeadEl = document.getElementById('bot-lead');
    bLeadEl = document.getElementById('top-lead');

    setupEventListeners();
    initWorker();
    startNewGame();
  };

  const setupEventListeners = () => {
    // Difficulty Level Buttons (Bob / Pip / Nova)
    document.querySelectorAll('.chess-diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioManager.playClick();
        document.querySelectorAll('.chess-diff-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        difficulty = btn.getAttribute('data-diff');
        updatePlayerLabels();
        if (statusEl && !isGameOver) {
          const names = { beginner: 'BOB (EASY)', medium: 'PIP (MEDIUM)', hard: 'NOVA (HARD)' };
          statusEl.textContent = `PLAYING ${names[difficulty] || 'AI'}`;
          setTimeout(() => {
            if (!isGameOver && statusEl) {
              statusEl.textContent = engine.turn === 'w' ? 'WHITE TO MOVE' : 'BLACK TO MOVE';
            }
          }, 1200);
        }
      });
    });

    // Undo
    document.getElementById('btn-chess-undo')?.addEventListener('click', () => {
      AudioManager.playClick();
      undoMoves();
    });

    // Hint
    document.getElementById('btn-chess-hint')?.addEventListener('click', () => {
      AudioManager.playClick();
      showHint();
    });

    // Flip Board
    document.getElementById('btn-chess-flip')?.addEventListener('click', () => {
      AudioManager.playClick();
      isFlipped = !isFlipped;
      renderBoard();
    });

    // Offer Draw
    document.getElementById('btn-chess-draw')?.addEventListener('click', () => {
      AudioManager.playClick();
      handleDrawOffer();
    });

    // Resign
    document.getElementById('btn-chess-resign')?.addEventListener('click', () => {
      AudioManager.playClick();
      if (confirm('Are you sure you want to resign the game?')) {
        handleGameOver('loss', 'Resignation');
      }
    });

    // New Game Match
    document.getElementById('btn-chess-new')?.addEventListener('click', () => {
      AudioManager.playClick();
      startNewGame();
    });
  };

  const startNewGame = (sideChoice = 'w') => {
    if (!engine) engine = new ChessEngine();
    else engine.reset();

    isGameOver = false;
    isAiThinking = false;
    selectedSquare = null;
    legalMovesForSelected = [];
    lastMove = null;
    clearHintArrow();

    // Determine player color
    if (sideChoice === 'random') {
      actualPlayerColor = Math.random() < 0.5 ? 'w' : 'b';
    } else {
      actualPlayerColor = sideChoice;
    }

    // Flip board if player is black
    isFlipped = (actualPlayerColor === 'b');

    // Update names & tags
    updatePlayerLabels();

    // Timers
    timerMinutes = Storage.getChessTimer();
    if (timerMinutes > 0) {
      whiteTimeLeft = timerMinutes * 60;
      blackTimeLeft = timerMinutes * 60;
      startClock();
    } else {
      stopClock();
      if (wClockEl) wClockEl.textContent = 'OFF';
      if (bClockEl) bClockEl.textContent = 'OFF';
    }

    renderBoard();
    updateUI();

    // If player is Black, AI plays White first!
    if (actualPlayerColor === 'b') {
      triggerAiMove();
    }
  };

  const updatePlayerLabels = () => {
    const isPlayerWhite = (actualPlayerColor === 'w');
    const topName = document.getElementById('top-name');
    const topTag = document.getElementById('top-tag');
    const topAvatar = document.getElementById('top-avatar');
    const botName = document.getElementById('bot-name');
    const botTag = document.getElementById('bot-tag');
    const botAvatar = document.getElementById('bot-avatar');

    const aiPersonalities = {
      beginner: { name: 'Bob the Bunny 🥕', avatar: '🐣', desc: 'Cute Casual' },
      medium: { name: 'Pip the Fox 🐾', avatar: '🦊', desc: 'Clever Tactical' },
      hard: { name: 'Nova the Queen 👑', avatar: '✨', desc: 'Master Mind' }
    };
    const currentAI = aiPersonalities[difficulty] || aiPersonalities.hard;

    if (isPlayerWhite) {
      if (topName) topName.textContent = currentAI.name;
      if (topTag) topTag.textContent = `Black • ${currentAI.desc}`;
      if (topAvatar) topAvatar.textContent = currentAI.avatar;
      if (botName) botName.textContent = 'You (Champion)';
      if (botTag) botTag.textContent = 'White • 💖';
      if (botAvatar) botAvatar.textContent = '🐱';
    } else {
      if (topName) topName.textContent = currentAI.name;
      if (topTag) topTag.textContent = `White • ${currentAI.desc}`;
      if (topAvatar) topAvatar.textContent = currentAI.avatar;
      if (botName) botName.textContent = 'You (Champion)';
      if (botTag) botTag.textContent = 'Black • 💖';
      if (botAvatar) botAvatar.textContent = '🐱';
    }
  };

  // Clock Handlers
  const startClock = () => {
    stopClock();
    timerInterval = setInterval(() => {
      if (isGameOver) return;
      if (engine.turn === 'w') {
        whiteTimeLeft--;
        if (whiteTimeLeft <= 0) {
          whiteTimeLeft = 0;
          updateClockUI();
          handleGameOver(actualPlayerColor === 'w' ? 'loss' : 'win', 'White ran out of time!');
        }
      } else {
        blackTimeLeft--;
        if (blackTimeLeft <= 0) {
          blackTimeLeft = 0;
          updateClockUI();
          handleGameOver(actualPlayerColor === 'b' ? 'loss' : 'win', 'Black ran out of time!');
        }
      }
      updateClockUI();
    }, 1000);
    updateClockUI();
  };

  const stopClock = () => {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const updateClockUI = () => {
    if (timerMinutes === 0) return;
    const isPlayerWhite = (actualPlayerColor === 'w');
    const botClock = isPlayerWhite ? formatTime(whiteTimeLeft) : formatTime(blackTimeLeft);
    const topClock = isPlayerWhite ? formatTime(blackTimeLeft) : formatTime(whiteTimeLeft);

    if (wClockEl) {
      wClockEl.textContent = botClock;
      wClockEl.classList.toggle('active-clock', engine.turn === actualPlayerColor);
    }
    if (bClockEl) {
      bClockEl.textContent = topClock;
      bClockEl.classList.toggle('active-clock', engine.turn !== actualPlayerColor);
    }
  };

  // Render 8x8 Board
  const renderBoard = () => {
    if (!gridEl || !engine) return;
    gridEl.innerHTML = '';

    const kingInCheckSq = engine.isKingInCheck() ? engine.findKing(engine.turn) : -1;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        // Perspective Flip
        const displayRow = isFlipped ? 7 - r : r;
        const displayCol = isFlipped ? 7 - c : c;
        const sq = displayRow * 8 + displayCol;

        const isLight = (displayRow + displayCol) % 2 === 0;
        const sqEl = document.createElement('div');
        sqEl.className = `chess-square ${isLight ? 'square-light' : 'square-dark'}`;
        sqEl.setAttribute('data-sq', sq);

        // Coordinates
        if (c === 0) {
          const rankLabel = document.createElement('span');
          rankLabel.className = 'coord-rank';
          rankLabel.textContent = 8 - displayRow;
          sqEl.appendChild(rankLabel);
        }
        if (r === 7) {
          const fileLabel = document.createElement('span');
          fileLabel.className = 'coord-file';
          fileLabel.textContent = 'abcdefgh'[displayCol];
          sqEl.appendChild(fileLabel);
        }

        // Selection / Last Move / Check Highlights
        if (selectedSquare === sq) {
          sqEl.classList.add('square-selected');
        }
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) {
          sqEl.classList.add('square-last-move');
        }
        if (kingInCheckSq === sq) {
          sqEl.classList.add('square-check');
        }

        // Legal Target Indicators
        const targetMove = legalMovesForSelected.find((m) => m.to === sq);
        if (targetMove) {
          if (targetMove.capture) {
            const ring = document.createElement('div');
            ring.className = 'capture-ring';
            sqEl.appendChild(ring);
          } else {
            const dot = document.createElement('div');
            dot.className = 'legal-dot';
            sqEl.appendChild(dot);
          }
        }

        // Piece
        const piece = engine.board[sq];
        if (piece) {
          const pieceImg = document.createElement('img');
          pieceImg.className = 'chess-piece';
          pieceImg.src = `assets/pieces/${piece}.svg`;
          pieceImg.alt = piece;

          const isPlayerPiece = (piece[0] === actualPlayerColor);
          pieceImg.draggable = (isPlayerPiece && engine.turn === actualPlayerColor);

          // ONLY attach drag / touch interactions to the player's own pieces!
          if (isPlayerPiece) {
            setupPieceDragEvents(pieceImg, sq);
          } else {
            // Opponent pieces pass through click & drop directly to the underlying square
            pieceImg.style.pointerEvents = 'none';
          }

          sqEl.appendChild(pieceImg);
        }

        // Square Click Listener (Handles tap-to-move and tap-to-capture)
        sqEl.addEventListener('click', () => handleSquareClick(sq));

        gridEl.appendChild(sqEl);
      }
    }
  };

  // Helper to dynamically highlight legal dots & capture rings without wiping the DOM
  const highlightLegalMoves = (sq) => {
    document.querySelectorAll('.square-selected').forEach((el) => el.classList.remove('square-selected'));
    document.querySelectorAll('.legal-dot, .capture-ring').forEach((el) => el.remove());

    const selectedSqEl = gridEl.querySelector(`[data-sq="${sq}"]`);
    if (selectedSqEl) selectedSqEl.classList.add('square-selected');

    legalMovesForSelected.forEach((m) => {
      const destSqEl = gridEl.querySelector(`[data-sq="${m.to}"]`);
      if (destSqEl) {
        if (m.capture) {
          const ring = document.createElement('div');
          ring.className = 'capture-ring';
          destSqEl.appendChild(ring);
        } else {
          const dot = document.createElement('div');
          dot.className = 'legal-dot';
          destSqEl.appendChild(dot);
        }
      }
    });
  };

  // Drag and Drop implementation
  const setupPieceDragEvents = (pieceImg, sq) => {
    // Desktop Drag & Drop
    pieceImg.addEventListener('dragstart', (e) => {
      if (engine.turn !== actualPlayerColor || isAiThinking || isGameOver) {
        e.preventDefault();
        return;
      }
      draggedSquare = sq;
      selectedSquare = sq;
      legalMovesForSelected = engine.generateLegalMoves().filter((m) => m.from === sq);
      pieceImg.classList.add('dragging');
      e.dataTransfer.setData('text/plain', String(sq));
      e.dataTransfer.effectAllowed = 'move';
      highlightLegalMoves(sq);
    });

    pieceImg.addEventListener('dragend', () => {
      pieceImg.classList.remove('dragging');
    });

    // Touch Support for Mobile / Tablet
    let touchStartX = 0;
    let touchStartY = 0;
    let hasMoved = false;

    pieceImg.addEventListener('touchstart', (e) => {
      if (engine.turn !== actualPlayerColor || isAiThinking || isGameOver) return;
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      hasMoved = false;
      draggedSquare = sq;
      selectedSquare = sq;
      legalMovesForSelected = engine.generateLegalMoves().filter((m) => m.from === sq);
      highlightLegalMoves(sq);
    }, { passive: true });

    pieceImg.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      if (Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY) > 12) {
        hasMoved = true;
      }
    }, { passive: true });

    pieceImg.addEventListener('touchend', (e) => {
      if (draggedSquare === null) return;
      if (!hasMoved) {
        // Simple tap: keep selected & board highlighted for target tap
        return;
      }
      // Drag release: determine drop target square from coordinates
      const t = e.changedTouches[0];
      const elem = document.elementFromPoint(t.clientX, t.clientY);
      const targetSqEl = elem?.closest('.chess-square');
      if (targetSqEl) {
        const toSq = parseInt(targetSqEl.getAttribute('data-sq'), 10);
        attemptMove(draggedSquare, toSq);
      } else {
        renderBoard();
      }
      draggedSquare = null;
    });
  };

  // Drop targets setup on frame
  const setupDropZone = () => {
    const frame = document.getElementById('chess-frame');
    if (!frame) return;

    frame.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
    frame.addEventListener('drop', (e) => {
      e.preventDefault();
      const targetSquareEl = e.target.closest('.chess-square');
      if (targetSquareEl && draggedSquare !== null) {
        const toSq = parseInt(targetSquareEl.getAttribute('data-sq'), 10);
        attemptMove(draggedSquare, toSq);
      }
      draggedSquare = null;
    });
  };

  // Tap-to-Select & Tap-to-Move
  const handleSquareClick = (sq) => {
    if (isGameOver || isAiThinking) return;

    clearHintArrow();

    // If player's turn:
    if (engine.turn === actualPlayerColor) {
      if (selectedSquare !== null) {
        // Attempt move / capture to clicked square
        const move = legalMovesForSelected.find((m) => m.to === sq);
        if (move) {
          attemptMove(selectedSquare, sq);
          return;
        }
      }

      // Select new piece if it belongs to player
      const piece = engine.board[sq];
      if (piece && piece[0] === actualPlayerColor) {
        selectedSquare = sq;
        legalMovesForSelected = engine.generateLegalMoves().filter((m) => m.from === sq);
        AudioManager.playClick();
      } else {
        selectedSquare = null;
        legalMovesForSelected = [];
      }

      renderBoard();
    }
  };

  // Cute capture sparkle animation
  const triggerCaptureSparkle = (sq) => {
    requestAnimationFrame(() => {
      const sqEl = gridEl?.querySelector(`[data-sq="${sq}"]`);
      if (!sqEl) return;
      const sparkle = document.createElement('div');
      sparkle.className = 'cute-capture-sparkle';
      const emojis = ['💖', '✨', '⭐', '💥', '🌸'];
      sparkle.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      sqEl.appendChild(sparkle);
      setTimeout(() => sparkle.remove(), 900);
    });
  };

  // Move validation & Promotion Handling
  const attemptMove = (from, to) => {
    const candidateMoves = legalMovesForSelected.filter((m) => m.to === to);
    if (candidateMoves.length === 0) {
      selectedSquare = null;
      legalMovesForSelected = [];
      renderBoard();
      return;
    }

    // Check for Pawn Promotion Picker
    if (candidateMoves.some((m) => m.promo)) {
      pendingPromoMove = { from, to, moves: candidateMoves };
      showPromotionDialog(candidateMoves);
      return;
    }

    executeMove(candidateMoves[0]);
  };

  const showPromotionDialog = (moves) => {
    if (!promoModalEl) return;
    const card = document.getElementById('chess-promo-card');
    card.innerHTML = '';

    ['Q', 'R', 'B', 'N'].forEach((promo) => {
      const btn = document.createElement('div');
      btn.className = 'promo-piece-btn';
      btn.innerHTML = `<img src="assets/pieces/${actualPlayerColor}${promo}.svg" alt="${promo}">`;
      btn.addEventListener('click', () => {
        AudioManager.playClick();
        promoModalEl.style.display = 'none';
        const targetMove = moves.find((m) => m.promo === promo) || moves[0];
        executeMove(targetMove);
      });
      card.appendChild(btn);
    });

    promoModalEl.style.display = 'flex';
  };

  // Execute Move
  const executeMove = (move) => {
    const isCapture = move.capture;
    const san = engine.moveToAlgebraic(move);

    engine.makeMove(move);
    if (engine.history.length > 0) {
      engine.history[engine.history.length - 1].san = san;
    }
    lastMove = move;
    selectedSquare = null;
    legalMovesForSelected = [];

    // Play appropriate sound & visual sparkle
    if (engine.isCheckmate()) {
      AudioManager.playWin();
    } else if (engine.isKingInCheck()) {
      AudioManager.playCheck();
    } else if (isCapture) {
      AudioManager.playCapture();
      triggerCaptureSparkle(move.to);
    } else {
      AudioManager.playMove();
    }

    renderBoard();
    updateUI(san);

    // Check terminal conditions
    if (checkTerminalState()) return;

    // AI Turn Trigger
    if (engine.turn !== actualPlayerColor) {
      triggerAiMove();
    }
  };

  const triggerAiMove = () => {
    isAiThinking = true;
    const names = { beginner: 'Bob is thinking... 🥕', medium: 'Pip is thinking... 🦊', hard: 'Nova is thinking... 👑' };
    if (statusEl) {
      statusEl.innerHTML = `<span class="thinking-pulse"></span> <span>${names[difficulty] || 'Opponent is thinking...'}</span>`;
    }

    if (aiWorker) {
      aiWorker.postMessage({
        fen: engine.getFEN(),
        difficulty
      });
    } else {
      // Async fallback
      setTimeout(() => {
        const result = findBestChessMove(engine, difficulty);
        handleAiMoveResult(result);
      }, 350);
    }
  };

  const handleAiMoveResult = (result) => {
    isAiThinking = false;
    if (isGameOver || !result) return;

    const move = result.move || result;
    if (!move) return;

    const isCapture = move.capture;
    const san = engine.moveToAlgebraic(move);

    engine.makeMove(move);
    if (engine.history.length > 0) {
      engine.history[engine.history.length - 1].san = san;
    }
    lastMove = move;

    if (engine.isCheckmate()) {
      AudioManager.playLose();
    } else if (engine.isKingInCheck()) {
      AudioManager.playCheck();
    } else if (isCapture) {
      AudioManager.playCapture();
    } else {
      AudioManager.playMove();
    }

    renderBoard();
    updateUI(san);
    checkTerminalState();
  };

  // Terminal State Evaluator
  const checkTerminalState = () => {
    if (engine.isCheckmate()) {
      const winner = engine.turn === 'w' ? 'Black' : 'White';
      const isPlayerWin = (winner === (actualPlayerColor === 'w' ? 'White' : 'Black'));
      handleGameOver(isPlayerWin ? 'win' : 'loss', `Checkmate! ${winner} wins.`);
      return true;
    }

    if (engine.isStalemate()) {
      handleGameOver('draw', 'Stalemate! No legal moves available.');
      return true;
    }

    if (engine.isThreefoldRepetition()) {
      handleGameOver('draw', 'Draw by Threefold Repetition.');
      return true;
    }

    if (engine.isFiftyMoveRule()) {
      handleGameOver('draw', 'Draw by 50-Move Rule.');
      return true;
    }

    if (engine.isInsufficientMaterial()) {
      handleGameOver('draw', 'Draw by Insufficient Material.');
      return true;
    }

    return false;
  };

  const handleGameOver = (result, reason) => {
    isGameOver = true;
    stopClock();

    Storage.updateChessStats(difficulty, result);
    App.updateHomeStats();

    if (statusEl) {
      statusEl.textContent = reason.toUpperCase();
    }

    App.showGameOverModal({
      title: result === 'win' ? 'VICTORY!' : result === 'loss' ? 'DEFEAT' : 'DRAW',
      subtitle: reason,
      isNewBest: result === 'win',
      stats: [
        { label: 'Result', value: result.toUpperCase() },
        { label: 'Moves', value: engine.fullMoves },
        { label: 'Difficulty', value: difficulty.toUpperCase() }
      ],
      onReplay: () => startNewGame(actualPlayerColor),
      onMenu: () => Router.navigate('home')
    });
  };

  // Undo Moves (reverts both player & AI turns)
  const undoMoves = () => {
    if (isGameOver || isAiThinking || engine.history.length === 0) return;

    clearHintArrow();

    // Revert AI move if it was AI's turn or just moved
    if (engine.history.length >= 2) {
      engine.unmakeMove();
      engine.unmakeMove();
    } else if (engine.history.length === 1) {
      engine.unmakeMove();
    }

    lastMove = engine.history.length > 0 ? engine.history[engine.history.length - 1].move : null;
    selectedSquare = null;
    legalMovesForSelected = [];

    renderBoard();
    updateUI();
  };

  // Hint Arrow
  const showHint = () => {
    if (isGameOver || isAiThinking || engine.turn !== actualPlayerColor) return;

    clearHintArrow();
    const result = findBestChessMove(engine, 'hard');
    if (!result || !result.move) return;

    const move = result.move;
    drawHintArrow(move.from, move.to);
  };

  const drawHintArrow = (from, to) => {
    if (!arrowSvgEl) return;

    const fromR = isFlipped ? 7 - Math.floor(from / 8) : Math.floor(from / 8);
    const fromC = isFlipped ? 7 - (from % 8) : from % 8;
    const toR = isFlipped ? 7 - Math.floor(to / 8) : Math.floor(to / 8);
    const toC = isFlipped ? 7 - (to % 8) : to % 8;

    // Viewbox 800x800, cell is 100x100
    arrowSvgEl.setAttribute('viewBox', '0 0 800 800');
    const x1 = fromC * 100 + 50;
    const y1 = fromR * 100 + 50;
    const x2 = toC * 100 + 50;
    const y2 = toR * 100 + 50;

    arrowSvgEl.innerHTML = `
      <defs>
        <marker id="arrowHead" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
          <polygon points="0 0, 6 3, 0 6" fill="#fbbf24" />
        </marker>
      </defs>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fbbf24" stroke-width="10" stroke-linecap="round" opacity="0.85" marker-end="url(#arrowHead)" />
    `;
  };

  const clearHintArrow = () => {
    if (arrowSvgEl) arrowSvgEl.innerHTML = '';
  };

  const handleDrawOffer = () => {
    if (isGameOver || isAiThinking) return;
    // AI evaluates position: accepts if score between -80 and +80
    const evalScore = evaluatePosition(engine);
    if (Math.abs(evalScore) < 80) {
      alert('AI evaluates the position as balanced and ACCEPTS your draw offer!');
      handleGameOver('draw', 'Mutual Agreement Draw');
    } else {
      alert('AI declines the draw offer. The battle continues!');
    }
  };

  // Update Move History & Captured Piece Trays
  const updateUI = (newSan = null) => {
    // 1. Move History
    if (moveListEl) {
      if (engine.history.length === 0) {
        moveListEl.innerHTML = `<span style="color: var(--text-muted); font-size: 0.8rem; text-align: center; margin: auto;">Game Started</span>`;
      } else {
        const fullRows = [];
        for (let i = 0; i < engine.history.length; i += 2) {
          const moveNum = Math.floor(i / 2) + 1;
          const wMove = engine.history[i];
          const bMove = engine.history[i + 1];

          fullRows.push(`
            <div class="move-row">
              <span class="move-num">${moveNum}.</span>
              <span class="move-white ${!bMove && i === engine.history.length - 1 ? 'move-latest' : ''}">${wMove.san || '...'}</span>
              <span class="move-black ${bMove && i + 1 === engine.history.length - 1 ? 'move-latest' : ''}">${bMove ? bMove.san : ''}</span>
            </div>
          `);
        }
        moveListEl.innerHTML = fullRows.join('');
        moveListEl.scrollTop = moveListEl.scrollHeight;
      }
    }

    // 2. Turn Status Badge
    if (statusEl && !isGameOver) {
      statusEl.textContent = engine.turn === 'w' ? 'WHITE TO MOVE' : 'BLACK TO MOVE';
    }

    // 3. Captured Pieces & Material Calculation
    updateCapturedPieces();
  };

  const updateCapturedPieces = () => {
    const whiteCaptured = [];
    const blackCaptured = [];
    let whiteMaterial = 0;
    let blackMaterial = 0;

    engine.history.forEach((h) => {
      const cap = h.captured || h.epCapturedPiece;
      if (cap) {
        if (cap[0] === 'w') {
          blackCaptured.push(cap);
          blackMaterial += PIECE_VALUES[cap[1]] || 0;
        } else {
          whiteCaptured.push(cap);
          whiteMaterial += PIECE_VALUES[cap[1]] || 0;
        }
      }
    });

    const isPlayerWhite = (actualPlayerColor === 'w');
    const botTray = isPlayerWhite ? whiteCaptured : blackCaptured;
    const topTray = isPlayerWhite ? blackCaptured : whiteCaptured;

    if (wCapturedEl) {
      wCapturedEl.innerHTML = botTray.map((p) => `<img class="captured-mini-piece" src="assets/pieces/${p}.svg">`).join('');
    }
    if (bCapturedEl) {
      bCapturedEl.innerHTML = topTray.map((p) => `<img class="captured-mini-piece" src="assets/pieces/${p}.svg">`).join('');
    }

    const diff = whiteMaterial - blackMaterial;
    if (wLeadEl && bLeadEl) {
      wLeadEl.textContent = '';
      bLeadEl.textContent = '';
      if (diff > 0) {
        if (isPlayerWhite) wLeadEl.textContent = `+${Math.round(diff / 100)}`;
        else bLeadEl.textContent = `+${Math.round(diff / 100)}`;
      } else if (diff < 0) {
        if (isPlayerWhite) bLeadEl.textContent = `+${Math.round(-diff / 100)}`;
        else wLeadEl.textContent = `+${Math.round(-diff / 100)}`;
      }
    }
  };

  const applyTheme = (theme) => {
    const container = document.getElementById('chess-main-container');
    if (container) {
      container.className = `chess-container theme-${theme}`;
    }
  };

  const restart = () => {
    startNewGame(actualPlayerColor);
  };

  const init = () => {
    mount();
    setupDropZone();
  };

  const destroy = () => {
    isGameOver = true;
    stopClock();
    if (aiWorker) {
      aiWorker.terminate();
      aiWorker = null;
    }
  };

  return {
    init,
    destroy,
    restart,
    applyTheme,
    // Testing and engine hooks
    getEngine: () => engine,
    getSelectedSquare: () => selectedSquare,
    getLegalMoves: () => legalMovesForSelected,
    getLastMove: () => lastMove,
    renderBoardDirect: renderBoard,
    updateUIDirect: updateUI,
    startNewGameDirect: startNewGame,
    makeMoveDirect: executeMove,
    isKingInCheckDirect: (c) => engine.isKingInCheck(c)
  };
})();

if (window.Router) {
  Router.registerView('chess', () => {
    App.showRulesModal('chess', () => {
      ChessGame.init();
    });
  }, () => {
    ChessGame.destroy();
  });
}

if (typeof window !== 'undefined') {
  window.ChessGame = ChessGame;
}
