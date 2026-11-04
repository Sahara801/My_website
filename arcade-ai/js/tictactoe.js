/**
 * ARCADE AI - Neon Tic-Tac-Toe Game Engine
 * Features: Self-drawing SVG marks, Unbeatable Minimax AI, Medium/Easy AI,
 * Best-move Hint system, Animated golden winning beam, Scoreboard & Rematch flow.
 */

const TicTacToeGame = (() => {
  // Board state: array of 9 ('X', 'O', or null)
  let board = Array(9).fill(null);
  let isGameOver = false;
  let isAiThinking = false;
  let difficulty = 'hard'; // Unbeatable Minimax by default
  let hintsLeft = 3;
  let activeHintIndex = null;

  // Winning lines combinations
  const WINNING_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
    [0, 4, 8], [2, 4, 6]             // Diagonals
  ];

  // DOM elements
  let mountPoint, statusEl, hintBtn;
  let pScoreEl, aScoreEl, dScoreEl;

  const mount = () => {
    mountPoint = document.getElementById('ttt-mount-point');
    if (!mountPoint) return;

    mountPoint.innerHTML = `
      <div class="ttt-container">
        <!-- Scoreboard -->
        <div class="ttt-scoreboard">
          <div class="score-card player-card">
            <span class="score-label">YOU (X)</span>
            <span class="score-num player-score" id="ttt-score-player">0</span>
          </div>
          <div class="score-card draw-card">
            <span class="score-label">DRAWS</span>
            <span class="score-num draw-score" id="ttt-score-draw">0</span>
          </div>
          <div class="score-card ai-card">
            <span class="score-label">NEON BOT (O) 🌸</span>
            <span class="score-num ai-score" id="ttt-score-ai">0</span>
          </div>
        </div>

        <!-- Turn / Status Indicator -->
        <div class="ttt-status-indicator" id="ttt-status">
          <span>YOUR TURN (X)</span>
        </div>

        <!-- 3x3 Board Wrapper -->
        <div class="ttt-board-wrapper">
          <div class="ttt-grid" id="ttt-grid">
            ${Array.from({ length: 9 }).map((_, i) => `
              <div class="ttt-cell" data-index="${i}" role="button" aria-label="Square ${i + 1}" tabindex="0"></div>
            `).join('')}
          </div>
          <!-- SVG Winning Line Beam Overlay -->
          <svg class="winning-line-overlay" id="ttt-win-svg" viewBox="0 0 300 300"></svg>
        </div>

        <!-- Action Controls -->
        <div class="ttt-actions-row">
          <button class="btn-primary" id="btn-ttt-rematch">REMATCH</button>
          <button class="btn-secondary" id="btn-ttt-hint">HINT (3)</button>
        </div>
      </div>
    `;

    statusEl = document.getElementById('ttt-status');
    hintBtn = document.getElementById('btn-ttt-hint');
    pScoreEl = document.getElementById('ttt-score-player');
    dScoreEl = document.getElementById('ttt-score-draw');
    aScoreEl = document.getElementById('ttt-score-ai');

    setupEventListeners();
    updateScoreboardUI();
    resetRound();
  };

  const setupEventListeners = () => {
    // Board Cell Clicks
    const cells = document.querySelectorAll('.ttt-cell');
    cells.forEach((cell) => {
      const idx = parseInt(cell.getAttribute('data-index'), 10);
      const handleClick = () => handlePlayerMove(idx);

      cell.addEventListener('click', handleClick);
      cell.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      });
    });

    // Rematch Button
    document.getElementById('btn-ttt-rematch')?.addEventListener('click', () => {
      AudioManager.playClick();
      resetRound();
    });

    // Hint Button
    hintBtn?.addEventListener('click', handleHintClick);
  };

  const updateScoreboardUI = () => {
    const stats = Storage.getTicTacToeStats();
    const curr = stats[difficulty] || { wins: 0, losses: 0, draws: 0 };
    if (pScoreEl) pScoreEl.textContent = curr.wins;
    if (aScoreEl) aScoreEl.textContent = curr.losses;
    if (dScoreEl) dScoreEl.textContent = curr.draws;
  };

  const resetRound = () => {
    board = Array(9).fill(null);
    isGameOver = false;
    isAiThinking = false;
    hintsLeft = 3;
    activeHintIndex = null;

    if (hintBtn) {
      hintBtn.textContent = `HINT (${hintsLeft})`;
      hintBtn.disabled = false;
    }

    // Reset status
    if (statusEl) {
      statusEl.innerHTML = `<span>YOUR TURN</span>`;
    }

    // Clear UI Cells
    document.querySelectorAll('.ttt-cell').forEach((cell) => {
      cell.innerHTML = '';
      cell.className = 'ttt-cell';
    });

    // Clear Winning SVG
    const svg = document.getElementById('ttt-win-svg');
    if (svg) svg.innerHTML = '';
  };

  // Player Move (Always X)
  const handlePlayerMove = (index) => {
    if (isGameOver || isAiThinking || board[index] !== null) return;

    // Clear active hint glow if any
    clearHintGlow();

    makeMove(index, 'X');
    AudioManager.playMove();

    // Check terminal condition
    const win = checkWin(board, 'X');
    if (win) {
      handleGameOver('win', win.line);
      return;
    }

    if (isBoardFull(board)) {
      handleGameOver('draw');
      return;
    }

    // AI's Turn
    triggerAiTurn();
  };

  const triggerAiTurn = () => {
    isAiThinking = true;
    if (statusEl) {
      statusEl.innerHTML = `<span class="thinking-pulse"></span> <span>BOT THINKING... ✨</span>`;
    }

    // Human-like tactile delay (300ms)
    setTimeout(() => {
      if (isGameOver) return;

      const aiMove = computeAiMove(board, difficulty);
      makeMove(aiMove, 'O');
      AudioManager.playMove();
      isAiThinking = false;

      const win = checkWin(board, 'O');
      if (win) {
        handleGameOver('loss', win.line);
        return;
      }

      if (isBoardFull(board)) {
        handleGameOver('draw');
        return;
      }

      if (statusEl) {
        statusEl.innerHTML = `<span>YOUR TURN</span>`;
      }
    }, 320);
  };

  // Make move on data and DOM
  const makeMove = (index, mark) => {
    board[index] = mark;
    const cell = document.querySelector(`.ttt-cell[data-index="${index}"]`);
    if (!cell) return;

    cell.classList.add('taken');
    if (mark === 'X') {
      cell.innerHTML = `
        <svg class="mark-svg mark-x" viewBox="0 0 100 100">
          <path d="M 22,22 L 78,78" />
          <path d="M 78,22 L 22,78" />
        </svg>
      `;
    } else {
      cell.innerHTML = `
        <svg class="mark-svg mark-o" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="32" />
        </svg>
      `;
    }
  };

  // AI Move Calculation
  const computeAiMove = (currentBoard, diff) => {
    const available = [];
    currentBoard.forEach((v, i) => {
      if (v === null) available.push(i);
    });

    if (available.length === 0) return -1;

    if (diff === 'easy') {
      // Pure random move
      return available[Math.floor(Math.random() * available.length)];
    }

    if (diff === 'medium') {
      // 1. Check immediate win for O
      for (const idx of available) {
        const copy = [...currentBoard];
        copy[idx] = 'O';
        if (checkWin(copy, 'O')) return idx;
      }
      // 2. Check immediate block for X
      for (const idx of available) {
        const copy = [...currentBoard];
        copy[idx] = 'X';
        if (checkWin(copy, 'X')) return idx;
      }
      // 3. 50% minimax / 50% random
      if (Math.random() > 0.4) {
        return getBestMinimaxMove(currentBoard, 'O');
      }
      return available[Math.floor(Math.random() * available.length)];
    }

    // Hard: Perfect Unbeatable Minimax
    return getBestMinimaxMove(currentBoard, 'O');
  };

  // Perfect Minimax Algorithm
  const getBestMinimaxMove = (currBoard, player) => {
    let bestScore = player === 'O' ? -Infinity : Infinity;
    let bestMove = -1;

    for (let i = 0; i < 9; i++) {
      if (currBoard[i] === null) {
        currBoard[i] = player;
        const score = minimax(currBoard, 0, false, player);
        currBoard[i] = null;

        if (player === 'O') {
          if (score > bestScore) {
            bestScore = score;
            bestMove = i;
          }
        } else {
          if (score < bestScore) {
            bestScore = score;
            bestMove = i;
          }
        }
      }
    }

    return bestMove;
  };

  const minimax = (currBoard, depth, isMaximizing, targetPlayer) => {
    const oWin = checkWin(currBoard, 'O');
    if (oWin) return 10 - depth;

    const xWin = checkWin(currBoard, 'X');
    if (xWin) return depth - 10;

    if (isBoardFull(currBoard)) return 0;

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (currBoard[i] === null) {
          currBoard[i] = 'O';
          const evaluation = minimax(currBoard, depth + 1, false, targetPlayer);
          currBoard[i] = null;
          maxEval = Math.max(maxEval, evaluation);
        }
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (let i = 0; i < 9; i++) {
        if (currBoard[i] === null) {
          currBoard[i] = 'X';
          const evaluation = minimax(currBoard, depth + 1, true, targetPlayer);
          currBoard[i] = null;
          minEval = Math.min(minEval, evaluation);
        }
      }
      return minEval;
    }
  };

  // Hint calculation for Player (X)
  const handleHintClick = () => {
    if (isGameOver || isAiThinking || hintsLeft <= 0) return;

    clearHintGlow();

    // Calculate best move for X
    let bestScore = -Infinity;
    let bestMove = -1;

    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'X';
        // Minimax evaluates next state with O maximizing
        const score = -minimax(board, 0, true, 'X');
        board[i] = null;

        if (score > bestScore) {
          bestScore = score;
          bestMove = i;
        }
      }
    }

    if (bestMove !== -1) {
      AudioManager.playClick();
      hintsLeft--;
      if (hintBtn) hintBtn.textContent = `HINT (${hintsLeft})`;
      if (hintsLeft === 0 && hintBtn) hintBtn.disabled = true;

      activeHintIndex = bestMove;
      const targetCell = document.querySelector(`.ttt-cell[data-index="${bestMove}"]`);
      if (targetCell) {
        targetCell.classList.add('hint-glow');
      }
    }
  };

  const clearHintGlow = () => {
    if (activeHintIndex !== null) {
      const cell = document.querySelector(`.ttt-cell[data-index="${activeHintIndex}"]`);
      if (cell) cell.classList.remove('hint-glow');
      activeHintIndex = null;
    }
  };

  // Win Checker
  const checkWin = (b, mark) => {
    for (const line of WINNING_LINES) {
      const [a, c, d] = line;
      if (b[a] === mark && b[c] === mark && b[d] === mark) {
        return { line, mark };
      }
    }
    return null;
  };

  const isBoardFull = (b) => {
    return b.every((c) => c !== null);
  };

  // Draw Animated Golden Winning Beam
  const drawWinningBeam = (line) => {
    const svg = document.getElementById('ttt-win-svg');
    if (!svg) return;

    // Center coordinates in 300x300 SVG viewbox
    // Grid: (50, 150, 250)
    const centers = [
      { x: 50, y: 50 }, { x: 150, y: 50 }, { x: 250, y: 50 },
      { x: 50, y: 150 }, { x: 150, y: 150 }, { x: 250, y: 150 },
      { x: 50, y: 250 }, { x: 150, y: 250 }, { x: 250, y: 250 }
    ];

    const p1 = centers[line[0]];
    const p2 = centers[line[2]];

    svg.innerHTML = `
      <line class="winning-beam" x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" />
    `;

    // Highlight winning cells
    line.forEach((idx) => {
      const cell = document.querySelector(`.ttt-cell[data-index="${idx}"]`);
      if (cell) cell.classList.add('winner-cell');
    });
  };

  // Game Over Handling
  const handleGameOver = (result, line = null) => {
    isGameOver = true;
    clearHintGlow();

    Storage.updateTicTacToeStats(difficulty, result);
    updateScoreboardUI();
    App.updateHomeStats();

    if (result === 'win') {
      drawWinningBeam(line);
      AudioManager.playWin();
      App.fireConfetti(3500);
      if (statusEl) statusEl.innerHTML = `<span style="color: var(--accent-cyan);">VICTORY! YOU WON! 💖🎉</span>`;
    } else if (result === 'loss') {
      drawWinningBeam(line);
      AudioManager.playLose();
      if (statusEl) statusEl.innerHTML = `<span style="color: var(--accent-pink);">BOT WINS! REMATCH? 🍀</span>`;
    } else {
      AudioManager.playMove();
      if (statusEl) statusEl.innerHTML = `<span style="color: var(--accent-yellow);">IT'S A DRAW! WELL PLAYED! ✨</span>`;
    }
  };

  const restart = () => {
    resetRound();
  };

  const init = () => {
    mount();
  };

  const destroy = () => {
    isGameOver = true;
  };

  return {
    init,
    destroy,
    restart,
    // Testing and simulation hooks
    getState: () => ({
      board: [...board],
      isGameOver,
      isAiThinking,
      difficulty
    }),
    makeMoveDirect: makeMove,
    computeAiMove,
    checkWinDirect: checkWin,
    isBoardFullDirect: isBoardFull,
    resetRoundDirect: resetRound
  };
})();

if (window.Router) {
  Router.registerView('tictactoe', () => {
    App.showRulesModal('tictactoe', () => {
      TicTacToeGame.init();
    });
  }, () => {
    TicTacToeGame.destroy();
  });
}

if (typeof window !== 'undefined') {
  window.TicTacToeGame = TicTacToeGame;
}
