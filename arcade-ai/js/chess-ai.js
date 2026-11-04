/**
 * ARCADE AI - Chess Engine & AI Worker
 * Full FIDE legal move generation, perft, Alpha-Beta Minimax with Move Ordering,
 * Piece-Square Tables, Quiescence Search, and Web Worker thread support.
 */

class ChessEngine {
  constructor() {
    this.reset();
  }

  reset() {
    // 64-square array (0 = a8, 63 = h1)
    this.board = [
      'bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR',
      'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP',
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP',
      'wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'
    ];
    this.turn = 'w';
    this.castling = { K: true, Q: true, k: true, q: true };
    this.enPassant = null; // index of en-passant target square
    this.halfMoves = 0;
    this.fullMoves = 1;
    this.history = [];
    this.positionCounts = {};
    this.recordPosition();
  }

  cloneState() {
    return {
      board: [...this.board],
      turn: this.turn,
      castling: { ...this.castling },
      enPassant: this.enPassant,
      halfMoves: this.halfMoves,
      fullMoves: this.fullMoves
    };
  }

  // FEN Generator
  getFEN() {
    let fen = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r * 8 + c];
        if (!piece) {
          empty++;
        } else {
          if (empty > 0) {
            fen += empty;
            empty = 0;
          }
          const char = piece[1];
          fen += piece[0] === 'w' ? char.toUpperCase() : char.toLowerCase();
        }
      }
      if (empty > 0) fen += empty;
      if (r < 7) fen += '/';
    }

    fen += ` ${this.turn} `;
    let cast = '';
    if (this.castling.K) cast += 'K';
    if (this.castling.Q) cast += 'Q';
    if (this.castling.k) cast += 'k';
    if (this.castling.q) cast += 'q';
    fen += cast || '-';

    fen += ' ';
    if (this.enPassant !== null) {
      const c = this.enPassant % 8;
      const r = Math.floor(this.enPassant / 8);
      fen += 'abcdefgh'[c] + (8 - r);
    } else {
      fen += '-';
    }

    fen += ` ${this.halfMoves} ${this.fullMoves}`;
    return fen;
  }

  // Load from FEN string
  loadFEN(fen) {
    const parts = fen.trim().split(/\s+/);
    const rows = parts[0].split('/');
    this.board = Array(64).fill(null);

    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          c += parseInt(ch, 10);
        } else {
          const color = ch === ch.toUpperCase() ? 'w' : 'b';
          const type = ch.toUpperCase();
          this.board[r * 8 + c] = color + type;
          c++;
        }
      }
    }

    this.turn = parts[1] || 'w';
    const cast = parts[2] || '-';
    this.castling = {
      K: cast.includes('K'),
      Q: cast.includes('Q'),
      k: cast.includes('k'),
      q: cast.includes('q')
    };

    const ep = parts[3] || '-';
    if (ep !== '-') {
      const c = 'abcdefgh'.indexOf(ep[0]);
      const r = 8 - parseInt(ep[1], 10);
      this.enPassant = r * 8 + c;
    } else {
      this.enPassant = null;
    }

    this.halfMoves = parseInt(parts[4] || '0', 10);
    this.fullMoves = parseInt(parts[5] || '1', 10);
    this.history = [];
    this.positionCounts = {};
    this.recordPosition();
  }

  recordPosition() {
    const key = this.getPositionKey();
    this.positionCounts[key] = (this.positionCounts[key] || 0) + 1;
  }

  getPositionKey() {
    return `${this.board.join('')}|${this.turn}|${this.castling.K}${this.castling.Q}${this.castling.k}${this.castling.q}|${this.enPassant}`;
  }

  // Attack detection
  isSquareAttacked(sq, byColor) {
    const r = Math.floor(sq / 8);
    const c = sq % 8;

    // 1. Pawn attacks
    if (byColor === 'w') {
      if (r < 7) {
        if (c > 0 && this.board[(r + 1) * 8 + (c - 1)] === 'wP') return true;
        if (c < 7 && this.board[(r + 1) * 8 + (c + 1)] === 'wP') return true;
      }
    } else {
      if (r > 0) {
        if (c > 0 && this.board[(r - 1) * 8 + (c - 1)] === 'bP') return true;
        if (c < 7 && this.board[(r - 1) * 8 + (c + 1)] === 'bP') return true;
      }
    }

    // 2. Knight attacks
    const knightMoves = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1]
    ];
    for (const [dr, dc] of knightMoves) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = this.board[nr * 8 + nc];
        if (p === byColor + 'N') return true;
      }
    }

    // 3. Diagonal rays (Bishop / Queen)
    const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diagDirs) {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = this.board[nr * 8 + nc];
        if (p) {
          if (p === byColor + 'B' || p === byColor + 'Q') return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // 4. Straight rays (Rook / Queen)
    const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of straightDirs) {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = this.board[nr * 8 + nc];
        if (p) {
          if (p === byColor + 'R' || p === byColor + 'Q') return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // 5. King attacks (adjacent 1 square)
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const p = this.board[nr * 8 + nc];
          if (p === byColor + 'K') return true;
        }
      }
    }

    return false;
  }

  findKing(color) {
    const target = color + 'K';
    for (let i = 0; i < 64; i++) {
      if (this.board[i] === target) return i;
    }
    return -1;
  }

  isKingInCheck(color = this.turn) {
    const kingSq = this.findKing(color);
    if (kingSq === -1) return false;
    const enemy = color === 'w' ? 'b' : 'w';
    return this.isSquareAttacked(kingSq, enemy);
  }

  // Generate Pseudo-Legal Moves
  generatePseudoMoves(color = this.turn) {
    const moves = [];
    const isWhite = color === 'w';
    const enemy = isWhite ? 'b' : 'w';

    for (let sq = 0; sq < 64; sq++) {
      const piece = this.board[sq];
      if (!piece || piece[0] !== color) continue;

      const type = piece[1];
      const r = Math.floor(sq / 8);
      const c = sq % 8;

      if (type === 'P') {
        // Pawns
        const forward = isWhite ? -1 : 1;
        const startRow = isWhite ? 6 : 1;
        const promoRow = isWhite ? 0 : 7;
        const oneStep = (r + forward) * 8 + c;

        // 1-step push
        if (this.board[oneStep] === null) {
          if (r + forward === promoRow) {
            ['Q', 'R', 'B', 'N'].forEach((promo) => {
              moves.push({ from: sq, to: oneStep, promo });
            });
          } else {
            moves.push({ from: sq, to: oneStep });
            // 2-step push from starting rank
            if (r === startRow) {
              const twoStep = (r + forward * 2) * 8 + c;
              if (this.board[twoStep] === null) {
                moves.push({ from: sq, to: twoStep });
              }
            }
          }
        }

        // Diagonal Captures
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          const nr = r + forward;
          if (nc >= 0 && nc < 8) {
            const targetSq = nr * 8 + nc;
            const targetPiece = this.board[targetSq];

            if (targetPiece && targetPiece[0] === enemy) {
              if (nr === promoRow) {
                ['Q', 'R', 'B', 'N'].forEach((promo) => {
                  moves.push({ from: sq, to: targetSq, promo, capture: true });
                });
              } else {
                moves.push({ from: sq, to: targetSq, capture: true });
              }
            } else if (targetSq === this.enPassant) {
              // En Passant Capture
              moves.push({ from: sq, to: targetSq, capture: true, enPassant: true });
            }
          }
        }
      } else if (type === 'N') {
        // Knights
        const jumps = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        for (const [dr, dc] of jumps) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const to = nr * 8 + nc;
            const p = this.board[to];
            if (!p) {
              moves.push({ from: sq, to });
            } else if (p[0] === enemy) {
              moves.push({ from: sq, to, capture: true });
            }
          }
        }
      } else if (type === 'B' || type === 'R' || type === 'Q') {
        // Sliding Pieces
        let dirs = [];
        if (type === 'B' || type === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (type === 'R' || type === 'Q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);

        for (const [dr, dc] of dirs) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const to = nr * 8 + nc;
            const p = this.board[to];
            if (!p) {
              moves.push({ from: sq, to });
            } else {
              if (p[0] === enemy) {
                moves.push({ from: sq, to, capture: true });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (type === 'K') {
        // King 1-step
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const to = nr * 8 + nc;
              const p = this.board[to];
              if (!p) {
                moves.push({ from: sq, to });
              } else if (p[0] === enemy) {
                moves.push({ from: sq, to, capture: true });
              }
            }
          }
        }

        // Castling
        if (isWhite) {
          // White Kingside (e1: 60 -> g1: 62)
          if (this.castling.K && sq === 60) {
            if (
              this.board[61] === null && this.board[62] === null &&
              this.board[63] === 'wR' &&
              !this.isSquareAttacked(60, 'b') &&
              !this.isSquareAttacked(61, 'b') &&
              !this.isSquareAttacked(62, 'b')
            ) {
              moves.push({ from: 60, to: 62, castling: 'K' });
            }
          }
          // White Queenside (e1: 60 -> c1: 58)
          if (this.castling.Q && sq === 60) {
            if (
              this.board[59] === null && this.board[58] === null && this.board[57] === null &&
              this.board[56] === 'wR' &&
              !this.isSquareAttacked(60, 'b') &&
              !this.isSquareAttacked(59, 'b') &&
              !this.isSquareAttacked(58, 'b')
            ) {
              moves.push({ from: 60, to: 58, castling: 'Q' });
            }
          }
        } else {
          // Black Kingside (e8: 4 -> g8: 6)
          if (this.castling.k && sq === 4) {
            if (
              this.board[5] === null && this.board[6] === null &&
              this.board[7] === 'bR' &&
              !this.isSquareAttacked(4, 'w') &&
              !this.isSquareAttacked(5, 'w') &&
              !this.isSquareAttacked(6, 'w')
            ) {
              moves.push({ from: 4, to: 6, castling: 'k' });
            }
          }
          // Black Queenside (e8: 4 -> c8: 2)
          if (this.castling.q && sq === 4) {
            if (
              this.board[3] === null && this.board[2] === null && this.board[1] === null &&
              this.board[0] === 'bR' &&
              !this.isSquareAttacked(4, 'w') &&
              !this.isSquareAttacked(3, 'w') &&
              !this.isSquareAttacked(2, 'w')
            ) {
              moves.push({ from: 4, to: 2, castling: 'q' });
            }
          }
        }
      }
    }

    return moves;
  }

  // Make Move (Mutates state, saves for unmake)
  makeMove(move) {
    const piece = this.board[move.from];
    const captured = this.board[move.to];
    const prevCastling = { ...this.castling };
    const prevEP = this.enPassant;
    const prevHalf = this.halfMoves;
    const prevFull = this.fullMoves;

    let epCapturedSquare = null;
    let epCapturedPiece = null;

    // Save history
    this.history.push({
      move,
      piece,
      captured,
      castling: prevCastling,
      enPassant: prevEP,
      halfMoves: prevHalf,
      fullMoves: prevFull
    });

    // Move piece
    this.board[move.from] = null;

    // Handle En Passant Capture
    if (move.enPassant) {
      epCapturedSquare = this.turn === 'w' ? move.to + 8 : move.to - 8;
      epCapturedPiece = this.board[epCapturedSquare];
      this.board[epCapturedSquare] = null;
      this.history[this.history.length - 1].epCapturedSquare = epCapturedSquare;
      this.history[this.history.length - 1].epCapturedPiece = epCapturedPiece;
    }

    // Handle Promotion
    if (move.promo) {
      this.board[move.to] = this.turn + move.promo;
    } else {
      this.board[move.to] = piece;
    }

    // Handle Castling Rook Movement
    if (move.castling) {
      if (move.castling === 'K') {
        this.board[63] = null;
        this.board[61] = 'wR';
      } else if (move.castling === 'Q') {
        this.board[56] = null;
        this.board[59] = 'wR';
      } else if (move.castling === 'k') {
        this.board[7] = null;
        this.board[5] = 'bR';
      } else if (move.castling === 'q') {
        this.board[0] = null;
        this.board[3] = 'bR';
      }
    }

    // Update En Passant square for next turn
    if (piece[1] === 'P' && Math.abs(move.to - move.from) === 16) {
      this.enPassant = (move.from + move.to) / 2;
    } else {
      this.enPassant = null;
    }

    // Update Castling Rights
    if (piece === 'wK') {
      this.castling.K = false;
      this.castling.Q = false;
    } else if (piece === 'bK') {
      this.castling.k = false;
      this.castling.q = false;
    } else if (piece === 'wR') {
      if (move.from === 56) this.castling.Q = false;
      if (move.from === 63) this.castling.K = false;
    } else if (piece === 'bR') {
      if (move.from === 0) this.castling.q = false;
      if (move.from === 7) this.castling.k = false;
    }

    // If a rook is captured, remove castling rights for that corner
    if (move.to === 56) this.castling.Q = false;
    if (move.to === 63) this.castling.K = false;
    if (move.to === 0) this.castling.q = false;
    if (move.to === 7) this.castling.k = false;

    // Update Fifty-Move Clock
    if (piece[1] === 'P' || captured || move.enPassant) {
      this.halfMoves = 0;
    } else {
      this.halfMoves++;
    }

    if (this.turn === 'b') {
      this.fullMoves++;
    }

    this.turn = this.turn === 'w' ? 'b' : 'w';
    this.recordPosition();
  }

  // Unmake Move (Restores previous exact state)
  unmakeMove() {
    if (this.history.length === 0) return;
    const h = this.history.pop();
    const move = h.move;

    // Decrement position count
    const key = this.getPositionKey();
    if (this.positionCounts[key]) {
      this.positionCounts[key]--;
      if (this.positionCounts[key] <= 0) delete this.positionCounts[key];
    }

    this.turn = h.piece[0];
    this.board[move.from] = h.piece;
    this.board[move.to] = h.captured;

    if (h.epCapturedSquare !== undefined) {
      this.board[h.epCapturedSquare] = h.epCapturedPiece;
    }

    if (move.castling) {
      if (move.castling === 'K') {
        this.board[61] = null;
        this.board[63] = 'wR';
      } else if (move.castling === 'Q') {
        this.board[59] = null;
        this.board[56] = 'wR';
      } else if (move.castling === 'k') {
        this.board[5] = null;
        this.board[7] = 'bR';
      } else if (move.castling === 'q') {
        this.board[3] = null;
        this.board[0] = 'bR';
      }
    }

    this.castling = h.castling;
    this.enPassant = h.enPassant;
    this.halfMoves = h.halfMoves;
    this.fullMoves = h.fullMoves;
  }

  // Generate Strictly Legal Moves
  generateLegalMoves(color = this.turn) {
    const pseudo = this.generatePseudoMoves(color);
    const legal = [];

    for (const move of pseudo) {
      this.makeMove(move);
      // If king is in check after move -> ILLEGAL
      if (!this.isKingInCheck(color)) {
        legal.push(move);
      }
      this.unmakeMove();
    }

    return legal;
  }

  // Perft: Performance test to verify chess engine correctness
  perft(depth) {
    if (depth === 0) return 1;
    const moves = this.generateLegalMoves();
    if (depth === 1) return moves.length;

    let nodes = 0;
    for (const move of moves) {
      this.makeMove(move);
      nodes += this.perft(depth - 1);
      this.unmakeMove();
    }
    return nodes;
  }

  // Game Terminal Checks
  isCheckmate() {
    return this.isKingInCheck() && this.generateLegalMoves().length === 0;
  }

  isStalemate() {
    return !this.isKingInCheck() && this.generateLegalMoves().length === 0;
  }

  isThreefoldRepetition() {
    const key = this.getPositionKey();
    return (this.positionCounts[key] || 0) >= 3;
  }

  isFiftyMoveRule() {
    return this.halfMoves >= 100;
  }

  isInsufficientMaterial() {
    const pieces = [];
    for (let i = 0; i < 64; i++) {
      if (this.board[i]) pieces.push({ p: this.board[i], sq: i });
    }

    // K vs K
    if (pieces.length === 2) return true;

    // K+B vs K or K+N vs K
    if (pieces.length === 3) {
      const nonKing = pieces.find((x) => x.p[1] !== 'K');
      if (nonKing && (nonKing.p[1] === 'B' || nonKing.p[1] === 'N')) return true;
    }

    // K+B vs K+B (same square color bishops)
    if (pieces.length === 4) {
      const bishops = pieces.filter((x) => x.p[1] === 'B');
      if (bishops.length === 2 && bishops[0].p[0] !== bishops[1].p[0]) {
        const sqColor1 = (Math.floor(bishops[0].sq / 8) + (bishops[0].sq % 8)) % 2;
        const sqColor2 = (Math.floor(bishops[1].sq / 8) + (bishops[1].sq % 8)) % 2;
        if (sqColor1 === sqColor2) return true;
      }
    }

    return false;
  }

  // Algebraic Notation Converter
  moveToAlgebraic(move) {
    const piece = this.board[move.from];
    if (!piece) return '';
    const type = piece[1];

    if (move.castling) {
      return move.castling.toUpperCase() === 'K' ? 'O-O' : 'O-O-O';
    }

    let san = '';
    const toCol = 'abcdefgh'[move.to % 8];
    const toRow = 8 - Math.floor(move.to / 8);
    const toSquare = toCol + toRow;

    if (type === 'P') {
      if (move.capture) {
        san += 'abcdefgh'[move.from % 8] + 'x' + toSquare;
      } else {
        san += toSquare;
      }
      if (move.promo) {
        san += '=' + move.promo;
      }
    } else {
      san += type;
      if (move.capture) san += 'x';
      san += toSquare;
    }

    // Check / Checkmate suffix
    this.makeMove(move);
    if (this.isCheckmate()) {
      san += '#';
    } else if (this.isKingInCheck()) {
      san += '+';
    }
    this.unmakeMove();

    return san;
  }
}

// ==========================================================================
// Piece-Square Tables (PST) & Evaluation Engine
// ==========================================================================
const PIECE_VALUES = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000
};

// Simplified PST for White (invert row for Black)
const PST = {
  P: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0
  ],
  N: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50
  ],
  B: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20
  ],
  R: [
      0,  0,  0,  0,  0,  0,  0,  0,
      5, 10, 10, 10, 10, 10, 10,  5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
      0,  0,  0,  5,  5,  0,  0,  0
  ],
  Q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20
  ],
  K: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20
  ]
};

const evaluatePosition = (engine) => {
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const piece = engine.board[sq];
    if (!piece) continue;

    const color = piece[0];
    const type = piece[1];
    const val = PIECE_VALUES[type] || 0;

    let pstVal = 0;
    if (color === 'w') {
      pstVal = PST[type] ? PST[type][sq] : 0;
      score += val + pstVal;
    } else {
      // Invert row index for black
      const r = 7 - Math.floor(sq / 8);
      const c = sq % 8;
      const bSq = r * 8 + c;
      pstVal = PST[type] ? PST[type][bSq] : 0;
      score -= val + pstVal;
    }
  }

  // Perspective: positive means good for side to move
  return engine.turn === 'w' ? score : -score;
};

// Quiescence Search: avoids horizon effect
const quiescence = (engine, alpha, beta) => {
  const standPat = evaluatePosition(engine);
  if (standPat >= beta) return beta;
  if (alpha < standPat) alpha = standPat;

  const captureMoves = engine.generateLegalMoves().filter((m) => m.capture);
  // Sort captures by MVV-LVA
  captureMoves.sort((a, b) => {
    const pA = engine.board[a.to];
    const pB = engine.board[b.to];
    const valA = pA ? PIECE_VALUES[pA[1]] : 100;
    const valB = pB ? PIECE_VALUES[pB[1]] : 100;
    return valB - valA;
  });

  for (const move of captureMoves) {
    engine.makeMove(move);
    const score = -quiescence(engine, -beta, -alpha);
    engine.unmakeMove();

    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
};

// Alpha-Beta Search with Move Ordering
const alphaBeta = (engine, depth, alpha, beta) => {
  if (depth === 0) {
    return quiescence(engine, alpha, beta);
  }

  const moves = engine.generateLegalMoves();
  if (moves.length === 0) {
    if (engine.isKingInCheck()) return -20000 + (4 - depth); // Prefer faster mates
    return 0; // Stalemate
  }

  // Move ordering: captures first, then checks
  moves.sort((a, b) => {
    let scoreA = 0, scoreB = 0;
    if (a.capture) {
      const p = engine.board[a.to];
      scoreA += p ? PIECE_VALUES[p[1]] * 10 : 1000;
    }
    if (b.capture) {
      const p = engine.board[b.to];
      scoreB += p ? PIECE_VALUES[p[1]] * 10 : 1000;
    }
    return scoreB - scoreA;
  });

  for (const move of moves) {
    engine.makeMove(move);
    const score = -alphaBeta(engine, depth - 1, -beta, -alpha);
    engine.unmakeMove();

    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
};

// Search Best Move
const findBestMove = (engine, difficulty = 'hard') => {
  const legalMoves = engine.generateLegalMoves();
  if (legalMoves.length === 0) return null;

  if (difficulty === 'beginner') {
    // 35% chance to prioritize random capture, otherwise random safe move
    const captures = legalMoves.filter((m) => m.capture);
    if (captures.length > 0 && Math.random() < 0.35) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  const depth = difficulty === 'medium' ? 2 : 4;
  let bestScore = -Infinity;
  let bestMove = legalMoves[0];
  let alpha = -Infinity;
  const beta = Infinity;

  // Move ordering for root
  legalMoves.sort((a, b) => (b.capture ? 1 : 0) - (a.capture ? 1 : 0));

  for (const move of legalMoves) {
    engine.makeMove(move);
    const score = -alphaBeta(engine, depth - 1, -beta, -alpha);
    engine.unmakeMove();

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    if (score > alpha) {
      alpha = score;
    }
  }

  return { move: bestMove, score: bestScore };
};

// Worker Listener
if (typeof self !== 'undefined' && typeof window === 'undefined') {
  self.onmessage = function (e) {
    const { fen, difficulty } = e.data;
    const engine = new ChessEngine();
    engine.loadFEN(fen);
    const result = findBestMove(engine, difficulty);
    self.postMessage(result);
  };
}

// Global Export
if (typeof globalThis !== 'undefined') {
  globalThis.ChessEngine = ChessEngine;
  globalThis.findBestChessMove = findBestMove;
}
