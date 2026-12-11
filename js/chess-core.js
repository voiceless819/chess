/**
 * chess-core.js
 * Complete FIDE Chess Rules (0x88), SAN/UCI/FEN/PGN/Chess.com-HTML parsers,
 * Zobrist repetition tracking, ECO Opening Book, and Static Exchange helpers.
 */
(function (global) {
  'use strict';

  const EMPTY = 0;
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const WHITE = 0, BLACK = 8;

  const WP = 1, WN = 2, WB = 3, WR = 4, WQ = 5, WK = 6;
  const BP = 9, BN = 10, BB = 11, BR = 12, BQ = 13, BK = 14;

  const FLAG_EP = 1;
  const FLAG_CASTLE = 2;
  const FLAG_PAWN2 = 4;

  const CASTLE_WK = 1, CASTLE_WQ = 2, CASTLE_BK = 4, CASTLE_BQ = 8;

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const PIECE_CHAR_TO_CODE = {
    P: WP, N: WN, B: WB, R: WR, Q: WQ, K: WK,
    p: BP, n: BN, b: BB, r: BR, q: BQ, k: BK
  };
  const PIECE_CODE_TO_CHAR = {
    [WP]: 'P', [WN]: 'N', [WB]: 'B', [WR]: 'R', [WQ]: 'Q', [WK]: 'K',
    [BP]: 'p', [BN]: 'n', [BB]: 'b', [BR]: 'r', [BQ]: 'q', [BK]: 'k'
  };
  const PIECE_CODE_TO_ASSET = {
    [WP]: 'wp', [WN]: 'wn', [WB]: 'wb', [WR]: 'wr', [WQ]: 'wq', [WK]: 'wk',
    [BP]: 'bp', [BN]: 'bn', [BB]: 'bb', [BR]: 'br', [BQ]: 'bq', [BK]: 'bk'
  };
  const PIECE_VALUES = {
    [PAWN]: 100, [KNIGHT]: 320, [BISHOP]: 330, [ROOK]: 500, [QUEEN]: 900, [KING]: 20000
  };
  const PIECE_MATERIAL = {
    [PAWN]: 1, [KNIGHT]: 3, [BISHOP]: 3, [ROOK]: 5, [QUEEN]: 9, [KING]: 0
  };

  const KNIGHT_DIRS = [-33, -31, -18, -14, 14, 18, 31, 33];
  const BISHOP_DIRS = [-17, -15, 15, 17];
  const ROOK_DIRS = [-16, -1, 1, 16];
  const QUEEN_DIRS = [-17, -16, -15, -1, 1, 15, 16, 17];

  // Deterministic PRNG for Zobrist keys (shared consistency)
  const ZOBRIST_PIECES = new Int32Array(16 * 128 * 2);
  const ZOBRIST_CASTLE = new Int32Array(16 * 2);
  const ZOBRIST_EP = new Int32Array(16 * 2);
  const ZOBRIST_SIDE = new Int32Array(2);
  (function initZobrist() {
    let s = 0x9E3779B9 | 0;
    function next() {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return s | 0;
    }
    for (let i = 0; i < ZOBRIST_PIECES.length; i++) ZOBRIST_PIECES[i] = next();
    for (let i = 0; i < ZOBRIST_CASTLE.length; i++) ZOBRIST_CASTLE[i] = next();
    for (let i = 0; i < ZOBRIST_EP.length; i++) ZOBRIST_EP[i] = next();
    ZOBRIST_SIDE[0] = next();
    ZOBRIST_SIDE[1] = next();
  })();

  function sqToAlg(sq) {
    return String.fromCharCode(97 + (sq & 7)) + String.fromCharCode(49 + (sq >> 4));
  }

  function algToSq(alg) {
    if (!alg || alg.length < 2) return -1;
    const f = alg.charCodeAt(0) - 97;
    const r = alg.charCodeAt(1) - 49;
    if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
    return (r << 4) | f;
  }

  function sqToClassNum(sq) {
    return String((sq & 7) + 1) + String((sq >> 4) + 1);
  }

  function encodeMove(from, to, captured, promo, flags) {
    return (from & 0x7f) |
      ((to & 0x7f) << 7) |
      ((captured & 0xf) << 14) |
      ((promo & 0xf) << 18) |
      ((flags & 0xf) << 22);
  }

  function decodeMove(m) {
    return {
      from: m & 0x7f,
      to: (m >>> 7) & 0x7f,
      captured: (m >>> 14) & 0xf,
      promo: (m >>> 18) & 0xf,
      flags: (m >>> 22) & 0xf
    };
  }

  function moveToUci(m) {
    const d = typeof m === 'number' ? decodeMove(m) : m;
    let s = sqToAlg(d.from) + sqToAlg(d.to);
    if (d.promo) {
      s += ['', '', 'n', 'b', 'r', 'q'][d.promo];
    }
    return s;
  }

  class ChessBoard {
    constructor(fen) {
      this.board = new Int8Array(128);
      this.turn = WHITE;
      this.castling = 0;
      this.ep = -1;
      this.halfmove = 0;
      this.fullmove = 1;
      this.kingSq = { [WHITE]: -1, [BLACK]: -1 };
      this.hashHi = 0;
      this.hashLo = 0;
      this.history = [];
      this.repMap = new Map();
      this.loadFen(fen || START_FEN);
    }

    clone() {
      const c = new ChessBoard(START_FEN);
      c.board.set(this.board);
      c.turn = this.turn;
      c.castling = this.castling;
      c.ep = this.ep;
      c.halfmove = this.halfmove;
      c.fullmove = this.fullmove;
      c.kingSq = { [WHITE]: this.kingSq[WHITE], [BLACK]: this.kingSq[BLACK] };
      c.hashHi = this.hashHi;
      c.hashLo = this.hashLo;
      c.history = this.history.slice();
      c.repMap = new Map(this.repMap);
      return c;
    }

    computeHash() {
      let hi = 0, lo = 0;
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = this.board[sq];
          if (p) {
            const idx = (p * 128 + sq) * 2;
            hi ^= ZOBRIST_PIECES[idx];
            lo ^= ZOBRIST_PIECES[idx + 1];
          }
        }
      }
      hi ^= ZOBRIST_CASTLE[this.castling * 2];
      lo ^= ZOBRIST_CASTLE[this.castling * 2 + 1];
      if (this.ep !== -1) {
        const ef = this.ep & 7;
        hi ^= ZOBRIST_EP[ef * 2];
        lo ^= ZOBRIST_EP[ef * 2 + 1];
      }
      if (this.turn === BLACK) {
        hi ^= ZOBRIST_SIDE[0];
        lo ^= ZOBRIST_SIDE[1];
      }
      this.hashHi = hi;
      this.hashLo = lo;
    }

    getHashKey() {
      return (this.hashHi >>> 0).toString(16) + ':' + (this.hashLo >>> 0).toString(16);
    }

    loadFen(fen) {
      this.board.fill(EMPTY);
      this.kingSq = { [WHITE]: -1, [BLACK]: -1 };
      this.history = [];
      this.repMap = new Map();

      const parts = fen.trim().split(/\s+/);
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let f = 0;
        const boardRank = 7 - r;
        const rowStr = rows[r] || '';
        for (let i = 0; i < rowStr.length; i++) {
          const ch = rowStr[i];
          if (ch >= '1' && ch <= '8') {
            f += parseInt(ch, 10);
          } else {
            const code = PIECE_CHAR_TO_CODE[ch];
            if (code) {
              const sq = (boardRank << 4) | f;
              this.board[sq] = code;
              if ((code & 7) === KING) {
                this.kingSq[code & 8] = sq;
              }
              f++;
            }
          }
        }
      }

      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      this.castling = 0;
      const cStr = parts[2] || '-';
      if (cStr.indexOf('K') !== -1) this.castling |= CASTLE_WK;
      if (cStr.indexOf('Q') !== -1) this.castling |= CASTLE_WQ;
      if (cStr.indexOf('k') !== -1) this.castling |= CASTLE_BK;
      if (cStr.indexOf('q') !== -1) this.castling |= CASTLE_BQ;

      this.ep = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : -1;
      this.halfmove = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
      this.fullmove = parts[5] ? parseInt(parts[5], 10) || 1 : 1;

      this.computeHash();
      const key = this.getHashKey();
      this.repMap.set(key, 1);
    }

    getPositionKey() {
      // FEN without halfmove/fullmove (and normalized EP only if legal capture exists)
      const fullPos = this.getFen(true);
      if (this.ep === -1) return fullPos;
      const us = this.turn;
      const behind = this.ep + (us === WHITE ? -16 : 16);
      let hasCandidate = false;
      for (const df of [-1, 1]) {
        const psq = behind + df;
        if ((psq & 0x88) === 0 && this.board[psq] === (us | PAWN)) {
          hasCandidate = true;
          break;
        }
      }
      if (hasCandidate) {
        const legal = this.getLegalMoves();
        for (let i = 0; i < legal.length; i++) {
          if (decodeMove(legal[i]).flags & FLAG_EP) {
            return fullPos;
          }
        }
      }
      const lastSpace = fullPos.lastIndexOf(' ');
      return fullPos.slice(0, lastSpace) + ' -';
    }

    getFen(positionOnly) {
      let out = '';
      for (let r = 7; r >= 0; r--) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[(r << 4) | f];
          if (p === EMPTY) {
            empty++;
          } else {
            if (empty > 0) { out += empty; empty = 0; }
            out += PIECE_CODE_TO_CHAR[p];
          }
        }
        if (empty > 0) out += empty;
        if (r > 0) out += '/';
      }
      out += ' ' + (this.turn === WHITE ? 'w' : 'b');
      let c = '';
      if (this.castling & CASTLE_WK) c += 'K';
      if (this.castling & CASTLE_WQ) c += 'Q';
      if (this.castling & CASTLE_BK) c += 'k';
      if (this.castling & CASTLE_BQ) c += 'q';
      out += ' ' + (c || '-');
      out += ' ' + (this.ep !== -1 ? sqToAlg(this.ep) : '-');
      if (positionOnly) return out;
      out += ' ' + this.halfmove + ' ' + this.fullmove;
      return out;
    }

    isSquareAttacked(sq, byColor) {
      // Pawns
      const pawnDir = byColor === WHITE ? -16 : 16;
      const attackerPawn = byColor | PAWN;
      for (const df of [-1, 1]) {
        const psq = sq + pawnDir + df;
        if ((psq & 0x88) === 0 && this.board[psq] === attackerPawn) return true;
      }
      // Knights
      const attackerKnight = byColor | KNIGHT;
      for (let i = 0; i < 8; i++) {
        const nsq = sq + KNIGHT_DIRS[i];
        if ((nsq & 0x88) === 0 && this.board[nsq] === attackerKnight) return true;
      }
      // King
      const attackerKing = byColor | KING;
      for (let i = 0; i < 8; i++) {
        const ksq = sq + QUEEN_DIRS[i];
        if ((ksq & 0x88) === 0 && this.board[ksq] === attackerKing) return true;
      }
      // Diagonals (Bishop / Queen)
      const attackerBishop = byColor | BISHOP;
      const attackerQueen = byColor | QUEEN;
      for (let i = 0; i < 4; i++) {
        const d = BISHOP_DIRS[i];
        let cur = sq + d;
        while ((cur & 0x88) === 0) {
          const p = this.board[cur];
          if (p !== EMPTY) {
            if (p === attackerBishop || p === attackerQueen) return true;
            break;
          }
          cur += d;
        }
      }
      // Orthogonals (Rook / Queen)
      const attackerRook = byColor | ROOK;
      for (let i = 0; i < 4; i++) {
        const d = ROOK_DIRS[i];
        let cur = sq + d;
        while ((cur & 0x88) === 0) {
          const p = this.board[cur];
          if (p !== EMPTY) {
            if (p === attackerRook || p === attackerQueen) return true;
            break;
          }
          cur += d;
        }
      }
      return false;
    }

    isInCheck(color) {
      const side = color === undefined ? this.turn : color;
      const ksq = this.kingSq[side];
      if (ksq < 0) return false;
      return this.isSquareAttacked(ksq, side ^ 8);
    }

    generatePseudoMoves() {
      const moves = [];
      const us = this.turn;
      const them = us ^ 8;
      const pushDir = us === WHITE ? 16 : -16;
      const startRank = us === WHITE ? 1 : 6;
      const promoRank = us === WHITE ? 6 : 1;

      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = this.board[sq];
          if (p === EMPTY || (p & 8) !== us) continue;
          const pt = p & 7;

          if (pt === PAWN) {
            const one = sq + pushDir;
            if ((one & 0x88) === 0 && this.board[one] === EMPTY) {
              if (r === promoRank) {
                moves.push(encodeMove(sq, one, 0, QUEEN, 0));
                moves.push(encodeMove(sq, one, 0, ROOK, 0));
                moves.push(encodeMove(sq, one, 0, BISHOP, 0));
                moves.push(encodeMove(sq, one, 0, KNIGHT, 0));
              } else {
                moves.push(encodeMove(sq, one, 0, 0, 0));
                if (r === startRank) {
                  const two = one + pushDir;
                  if (this.board[two] === EMPTY) {
                    moves.push(encodeMove(sq, two, 0, 0, FLAG_PAWN2));
                  }
                }
              }
            }
            for (const df of [-1, 1]) {
              const capSq = sq + pushDir + df;
              if ((capSq & 0x88) !== 0) continue;
              const target = this.board[capSq];
              if (target !== EMPTY && (target & 8) === them) {
                if (r === promoRank) {
                  moves.push(encodeMove(sq, capSq, target, QUEEN, 0));
                  moves.push(encodeMove(sq, capSq, target, ROOK, 0));
                  moves.push(encodeMove(sq, capSq, target, BISHOP, 0));
                  moves.push(encodeMove(sq, capSq, target, KNIGHT, 0));
                } else {
                  moves.push(encodeMove(sq, capSq, target, 0, 0));
                }
              } else if (capSq === this.ep) {
                moves.push(encodeMove(sq, capSq, them | PAWN, 0, FLAG_EP));
              }
            }
          } else if (pt === KNIGHT) {
            for (let i = 0; i < 8; i++) {
              const to = sq + KNIGHT_DIRS[i];
              if ((to & 0x88) !== 0) continue;
              const t = this.board[to];
              if (t === EMPTY || (t & 8) === them) {
                moves.push(encodeMove(sq, to, t, 0, 0));
              }
            }
          } else if (pt === BISHOP || pt === ROOK || pt === QUEEN) {
            const dirs = pt === BISHOP ? BISHOP_DIRS : (pt === ROOK ? ROOK_DIRS : QUEEN_DIRS);
            for (let i = 0; i < dirs.length; i++) {
              const d = dirs[i];
              let to = sq + d;
              while ((to & 0x88) === 0) {
                const t = this.board[to];
                if (t === EMPTY) {
                  moves.push(encodeMove(sq, to, 0, 0, 0));
                } else {
                  if ((t & 8) === them) {
                    moves.push(encodeMove(sq, to, t, 0, 0));
                  }
                  break;
                }
                to += d;
              }
            }
          } else if (pt === KING) {
            for (let i = 0; i < 8; i++) {
              const to = sq + QUEEN_DIRS[i];
              if ((to & 0x88) !== 0) continue;
              const t = this.board[to];
              if (t === EMPTY || (t & 8) === them) {
                moves.push(encodeMove(sq, to, t, 0, 0));
              }
            }
            // Castling
            if (us === WHITE && sq === 0x04) {
              if ((this.castling & CASTLE_WK) &&
                  this.board[0x05] === EMPTY && this.board[0x06] === EMPTY &&
                  this.board[0x07] === WR &&
                  !this.isSquareAttacked(0x04, BLACK) &&
                  !this.isSquareAttacked(0x05, BLACK) &&
                  !this.isSquareAttacked(0x06, BLACK)) {
                moves.push(encodeMove(0x04, 0x06, 0, 0, FLAG_CASTLE));
              }
              if ((this.castling & CASTLE_WQ) &&
                  this.board[0x03] === EMPTY && this.board[0x02] === EMPTY && this.board[0x01] === EMPTY &&
                  this.board[0x00] === WR &&
                  !this.isSquareAttacked(0x04, BLACK) &&
                  !this.isSquareAttacked(0x03, BLACK) &&
                  !this.isSquareAttacked(0x02, BLACK)) {
                moves.push(encodeMove(0x04, 0x02, 0, 0, FLAG_CASTLE));
              }
            } else if (us === BLACK && sq === 0x74) {
              if ((this.castling & CASTLE_BK) &&
                  this.board[0x75] === EMPTY && this.board[0x76] === EMPTY &&
                  this.board[0x77] === BR &&
                  !this.isSquareAttacked(0x74, WHITE) &&
                  !this.isSquareAttacked(0x75, WHITE) &&
                  !this.isSquareAttacked(0x76, WHITE)) {
                moves.push(encodeMove(0x74, 0x76, 0, 0, FLAG_CASTLE));
              }
              if ((this.castling & CASTLE_BQ) &&
                  this.board[0x73] === EMPTY && this.board[0x72] === EMPTY && this.board[0x71] === EMPTY &&
                  this.board[0x70] === BR &&
                  !this.isSquareAttacked(0x74, WHITE) &&
                  !this.isSquareAttacked(0x73, WHITE) &&
                  !this.isSquareAttacked(0x72, WHITE)) {
                moves.push(encodeMove(0x74, 0x72, 0, 0, FLAG_CASTLE));
              }
            }
          }
        }
      }
      return moves;
    }

    makeMoveRaw(m) {
      const from = m & 0x7f;
      const to = (m >>> 7) & 0x7f;
      const captured = (m >>> 14) & 0xf;
      const promo = (m >>> 18) & 0xf;
      const flags = (m >>> 22) & 0xf;

      const us = this.turn;
      const piece = this.board[from];

      this.history.push({
        move: m,
        piece,
        castling: this.castling,
        ep: this.ep,
        halfmove: this.halfmove,
        fullmove: this.fullmove,
        hashHi: this.hashHi,
        hashLo: this.hashLo
      });

      this.board[from] = EMPTY;
      const placed = promo ? (us | promo) : piece;
      this.board[to] = placed;

      if ((piece & 7) === KING) {
        this.kingSq[us] = to;
      }

      if (flags & FLAG_EP) {
        const capSq = us === WHITE ? to - 16 : to + 16;
        this.board[capSq] = EMPTY;
      } else if (flags & FLAG_CASTLE) {
        if (to === 0x06) { this.board[0x05] = WR; this.board[0x07] = EMPTY; }
        else if (to === 0x02) { this.board[0x03] = WR; this.board[0x00] = EMPTY; }
        else if (to === 0x76) { this.board[0x75] = BR; this.board[0x77] = EMPTY; }
        else if (to === 0x72) { this.board[0x73] = BR; this.board[0x70] = EMPTY; }
      }

      // Update castling rights
      if (from === 0x04 || to === 0x04) this.castling &= ~(CASTLE_WK | CASTLE_WQ);
      if (from === 0x74 || to === 0x74) this.castling &= ~(CASTLE_BK | CASTLE_BQ);
      if (from === 0x07 || to === 0x07) this.castling &= ~CASTLE_WK;
      if (from === 0x00 || to === 0x00) this.castling &= ~CASTLE_WQ;
      if (from === 0x77 || to === 0x77) this.castling &= ~CASTLE_BK;
      if (from === 0x70 || to === 0x70) this.castling &= ~CASTLE_BQ;

      // Update en passant
      this.ep = (flags & FLAG_PAWN2) ? (us === WHITE ? from + 16 : from - 16) : -1;

      // Update clocks
      if ((piece & 7) === PAWN || captured !== EMPTY) {
        this.halfmove = 0;
      } else {
        this.halfmove++;
      }
      if (us === BLACK) this.fullmove++;

      this.turn = us ^ 8;
      this.computeHash();
    }

    undoMoveRaw() {
      if (!this.history.length) return null;
      const h = this.history.pop();
      const m = h.move;
      const from = m & 0x7f;
      const to = (m >>> 7) & 0x7f;
      const captured = (m >>> 14) & 0xf;
      const flags = (m >>> 22) & 0xf;

      const us = this.turn ^ 8;
      this.turn = us;
      this.castling = h.castling;
      this.ep = h.ep;
      this.halfmove = h.halfmove;
      this.fullmove = h.fullmove;
      this.hashHi = h.hashHi;
      this.hashLo = h.hashLo;

      this.board[from] = h.piece;
      if ((h.piece & 7) === KING) {
        this.kingSq[us] = from;
      }

      if (flags & FLAG_EP) {
        this.board[to] = EMPTY;
        const capSq = us === WHITE ? to - 16 : to + 16;
        this.board[capSq] = captured;
      } else {
        this.board[to] = captured;
        if (flags & FLAG_CASTLE) {
          if (to === 0x06) { this.board[0x07] = WR; this.board[0x05] = EMPTY; }
          else if (to === 0x02) { this.board[0x00] = WR; this.board[0x03] = EMPTY; }
          else if (to === 0x76) { this.board[0x77] = BR; this.board[0x75] = EMPTY; }
          else if (to === 0x72) { this.board[0x70] = BR; this.board[0x73] = EMPTY; }
        }
      }
      return m;
    }

    getLegalMoves() {
      const pseudo = this.generatePseudoMoves();
      const legal = [];
      const us = this.turn;
      for (let i = 0; i < pseudo.length; i++) {
        const m = pseudo[i];
        this.makeMoveRaw(m);
        if (!this.isInCheck(us)) {
          legal.push(m);
        }
        this.undoMoveRaw();
      }
      return legal;
    }

    makeMove(m) {
      let moveInt = m;
      if (typeof m === 'string') {
        moveInt = m.length >= 4 && /^[a-h][1-8][a-h][1-8][nbrq]?$/.test(m)
          ? this.uciToMove(m)
          : this.sanToMove(m);
      }
      if (!moveInt) return null;
      const legal = this.getLegalMoves();
      if (legal.indexOf(moveInt) === -1) return null;
      const san = this.moveToSan(moveInt, legal);
      const d = decodeMove(moveInt);
      const movingPiece = this.board[d.from];
      this.makeMoveRaw(moveInt);
      const key = this.getHashKey();
      this.repMap.set(key, (this.repMap.get(key) || 0) + 1);
      return {
        move: moveInt,
        uci: moveToUci(moveInt),
        san,
        piece: movingPiece,
        from: d.from,
        to: d.to,
        captured: d.captured,
        promo: d.promo,
        flags: d.flags,
        inCheck: this.isInCheck(),
        isCheckmate: this.isCheckmate(),
        fen: this.getFen()
      };
    }

    undoMove() {
      if (!this.history.length) return null;
      const key = this.getHashKey();
      const cnt = this.repMap.get(key) || 0;
      if (cnt <= 1) this.repMap.delete(key);
      else this.repMap.set(key, cnt - 1);
      return this.undoMoveRaw();
    }

    moveToSan(m, cachedLegal) {
      const legal = cachedLegal || this.getLegalMoves();
      const d = decodeMove(m);
      const piece = this.board[d.from];
      const pt = piece & 7;

      let san = '';
      if (d.flags & FLAG_CASTLE) {
        san = (d.to & 7) === 6 ? 'O-O' : 'O-O-O';
      } else if (pt === PAWN) {
        if (d.captured) {
          san += String.fromCharCode(97 + (d.from & 7)) + 'x';
        }
        san += sqToAlg(d.to);
        if (d.promo) {
          san += '=' + ['', '', 'N', 'B', 'R', 'Q'][d.promo];
        }
      } else {
        san += ['', '', 'N', 'B', 'R', 'Q', 'K'][pt];
        let sameFile = false, sameRank = false, ambig = false;
        const fromFile = d.from & 7, fromRank = d.from >> 4;
        for (let i = 0; i < legal.length; i++) {
          const om = legal[i];
          if (om === m) continue;
          const od = decodeMove(om);
          if (od.to === d.to && this.board[od.from] === piece) {
            ambig = true;
            if ((od.from & 7) === fromFile) sameFile = true;
            if ((od.from >> 4) === fromRank) sameRank = true;
          }
        }
        if (ambig) {
          if (!sameFile) san += String.fromCharCode(97 + fromFile);
          else if (!sameRank) san += String.fromCharCode(49 + fromRank);
          else san += sqToAlg(d.from);
        }
        if (d.captured) san += 'x';
        san += sqToAlg(d.to);
      }

      this.makeMoveRaw(m);
      const inCheck = this.isInCheck();
      if (inCheck) {
        const oppLegal = this.getLegalMoves();
        san += oppLegal.length === 0 ? '#' : '+';
      }
      this.undoMoveRaw();
      return san;
    }

    uciToMove(uci) {
      if (!uci || uci.length < 4) return 0;
      const from = algToSq(uci.slice(0, 2));
      const to = algToSq(uci.slice(2, 4));
      const pMap = { n: KNIGHT, b: BISHOP, r: ROOK, q: QUEEN };
      const promo = uci[4] ? (pMap[uci[4].toLowerCase()] || 0) : 0;
      const legal = this.getLegalMoves();
      for (let i = 0; i < legal.length; i++) {
        const d = decodeMove(legal[i]);
        if (d.from === from && d.to === to && d.promo === promo) {
          return legal[i];
        }
      }
      return 0;
    }

    sanToMove(sanStr) {
      if (!sanStr) return 0;
      const figMap = { '♘': 'N', '♞': 'N', '♗': 'B', '♝': 'B', '♖': 'R', '♜': 'R', '♕': 'Q', '♛': 'Q', '♔': 'K', '♚': 'K' };
      let clean = sanStr.trim()
        .replace(/[♘♞♗♝♖♜♕♛♔♚]/g, (ch) => figMap[ch] || '')
        .replace(/[+#!?]+$/g, '')
        .replace(/^[0o]-[0o]-[0o]$/i, 'O-O-O')
        .replace(/^[0o]-[0o]$/i, 'O-O');
      const legal = this.getLegalMoves();
      for (let i = 0; i < legal.length; i++) {
        const candidate = this.moveToSan(legal[i], legal).replace(/[+#]+$/g, '');
        if (candidate === clean) return legal[i];
      }
      // Fallback tolerant matching (e.g. e8Q, e8(Q), e8/Q)
      const lowerClean = clean.replace(/[=()\/]/g, '');
      for (let i = 0; i < legal.length; i++) {
        const candidate = this.moveToSan(legal[i], legal).replace(/[+#=]+/g, '');
        if (candidate === lowerClean) return legal[i];
      }
      return 0;
    }

    isCheckmate() {
      return this.isInCheck() && this.getLegalMoves().length === 0;
    }

    isStalemate() {
      return !this.isInCheck() && this.getLegalMoves().length === 0;
    }

    isInsufficientMaterial() {
      let wMinors = [], bMinors = [];
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = this.board[sq];
          if (!p) continue;
          const pt = p & 7;
          if (pt === PAWN || pt === ROOK || pt === QUEEN) return false;
          if (pt === KNIGHT || pt === BISHOP) {
            const info = { pt, light: ((r + f) & 1) === 1 };
            if ((p & 8) === WHITE) wMinors.push(info);
            else bMinors.push(info);
          }
        }
      }
      if (wMinors.length === 0 && bMinors.length === 0) return true;
      if ((wMinors.length === 1 && bMinors.length === 0) || (bMinors.length === 1 && wMinors.length === 0)) return true;
      if (wMinors.length === 1 && bMinors.length === 1 &&
          wMinors[0].pt === BISHOP && bMinors[0].pt === BISHOP &&
          wMinors[0].light === bMinors[0].light) return true;
      return false;
    }

    isThreefoldRepetition() {
      const cnt = this.repMap.get(this.getHashKey()) || 0;
      return cnt >= 3;
    }

    isFiftyMove() {
      return this.halfmove >= 100;
    }

    getGameOverReason() {
      if (this.isCheckmate()) return this.turn === WHITE ? 'black_checkmate' : 'white_checkmate';
      if (this.isStalemate()) return 'stalemate';
      if (this.isInsufficientMaterial()) return 'insufficient';
      if (this.isThreefoldRepetition()) return 'repetition';
      if (this.isFiftyMove()) return 'fifty_move';
      return null;
    }

    getCapturedAndMaterial() {
      const startCounts = { [WP]: 8, [WN]: 2, [WB]: 2, [WR]: 2, [WQ]: 1, [BP]: 8, [BN]: 2, [BB]: 2, [BR]: 2, [BQ]: 1 };
      const curCounts = {};
      let wMat = 0, bMat = 0;
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const p = this.board[(r << 4) | f];
          if (!p) continue;
          curCounts[p] = (curCounts[p] || 0) + 1;
          const pt = p & 7;
          if ((p & 8) === WHITE) wMat += PIECE_MATERIAL[pt];
          else bMat += PIECE_MATERIAL[pt];
        }
      }
      // Captured by White = Black pieces missing; Captured by Black = White pieces missing
      const capturedByWhite = { p: 0, n: 0, b: 0, r: 0, q: 0 };
      const capturedByBlack = { p: 0, n: 0, b: 0, r: 0, q: 0 };
      capturedByWhite.p = Math.max(0, startCounts[BP] - (curCounts[BP] || 0));
      capturedByWhite.n = Math.max(0, startCounts[BN] - (curCounts[BN] || 0));
      capturedByWhite.b = Math.max(0, startCounts[BB] - (curCounts[BB] || 0));
      capturedByWhite.r = Math.max(0, startCounts[BR] - (curCounts[BR] || 0));
      capturedByWhite.q = Math.max(0, startCounts[BQ] - (curCounts[BQ] || 0));

      capturedByBlack.p = Math.max(0, startCounts[WP] - (curCounts[WP] || 0));
      capturedByBlack.n = Math.max(0, startCounts[WN] - (curCounts[WN] || 0));
      capturedByBlack.b = Math.max(0, startCounts[WB] - (curCounts[WB] || 0));
      capturedByBlack.r = Math.max(0, startCounts[WR] - (curCounts[WR] || 0));
      capturedByBlack.q = Math.max(0, startCounts[WQ] - (curCounts[WQ] || 0));

      return {
        capturedByWhite,
        capturedByBlack,
        whiteAdv: wMat - bMat,
        blackAdv: bMat - wMat
      };
    }

    /**
     * Static check whether a move leaves a piece meaningfully sacrificed (for Brilliant detection).
     * Evaluates net material change if opponent executes lowest-value recapture sequence on `to`.
     */
    isTacticalSacrifice(moveInt) {
      const d = decodeMove(moveInt);
      const movingPiece = this.board[d.from];
      const pt = movingPiece & 7;
      if (pt === KING) return false;
      const us = this.turn;
      const them = us ^ 8;
      const capVal = d.captured ? PIECE_VALUES[d.captured & 7] : 0;
      const movedVal = d.promo ? PIECE_VALUES[d.promo] : PIECE_VALUES[pt];

      // Only consider sacrifices where a piece worth >= knight is left vulnerable for lesser or free
      if (movedVal < PIECE_VALUES[KNIGHT] && !d.promo) return false;

      // Also check if another valuable piece of ours was left hanging after this move?
      // First check destination square SEE approximation:
      this.makeMoveRaw(moveInt);
      const attackers = this.getAttackersSorted(d.to, them);
      let isSac = false;
      if (attackers.length > 0) {
        const defenders = this.getAttackersSorted(d.to, us);
        // Simple SEE at `to`
        let gain = [capVal];
        let side = them;
        let idxA = 0, idxD = 0;
        let onSqVal = movedVal;
        let lastAtt = 0;
        // Simulate captures alternating
        while (true) {
          let attVal = 0;
          if (side === them) {
            if (idxA >= attackers.length) break;
            attVal = attackers[idxA++];
          } else {
            if (idxD >= defenders.length) break;
            attVal = defenders[idxD++];
          }
          gain.push(onSqVal - gain[gain.length - 1]);
          onSqVal = attVal;
          side ^= 8;
          if (gain.length > 8) break;
        }
        // Minimax backward
        for (let k = gain.length - 2; k >= 0; k--) {
          gain[k] = -Math.max(-gain[k], gain[k + 1]);
        }
        const netSee = gain[0];
        // Sacrificed >= 180 cp net at `to` (e.g., Rook for Knight/Pawn, Knight/Bishop for Pawn or nothing)
        if (netSee <= -180) {
          isSac = true;
        }
      }
      this.undoMoveRaw();
      return isSac;
    }

    /**
     * Inspects tactical and positional motifs produced by playing `uci` from the current position.
     */
    detectMoveMotifs(uci) {
      const m = this.uciToMove(uci);
      if (!m) return {};
      const d = decodeMove(m);
      const us = this.turn;
      const them = us ^ 8;
      const piece = this.board[d.from];
      const movedPt = piece & 7;
      const pt = d.promo || movedPt;

      const capWasUndefended = d.captured ? (this.getAttackersSorted(d.to, them).length === 0) : false;

      // Track friendly non-king pieces that were undefended & attacked BEFORE move
      const hangingBefore = new Set();
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = this.board[sq];
          if (p && (p & 8) === us) {
            const ppt = p & 7;
            if (ppt >= KNIGHT && ppt <= QUEEN && sq !== d.from) {
              const oa = this.getAttackersSorted(sq, them);
              const od = this.getAttackersSorted(sq, us);
              if (oa.length > 0 && (od.length === 0 || oa[0] < PIECE_VALUES[ppt])) {
                hangingBefore.add(sq);
              }
            }
          }
        }
      }

      this.makeMoveRaw(m);
      const givesCheck = this.isInCheck(them);
      const isMate = givesCheck && this.getLegalMoves().length === 0;

      // Count valuable enemy targets attacked from `to` + detect pins along sliding rays
      let attackedValuables = 0;
      const forkTargets = [];
      let createsPin = null;

      const addAttack = (sq) => {
        const t = this.board[sq];
        if (t && (t & 8) === them) {
          const tpt = t & 7;
          if (tpt === QUEEN || tpt === ROOK || tpt === KING || (tpt === BISHOP && pt <= KNIGHT) || (tpt === KNIGHT && pt === PAWN)) {
            attackedValuables++;
            forkTargets.push(tpt);
          } else if ((tpt === BISHOP || tpt === KNIGHT) && this.getAttackersSorted(sq, them).length === 0) {
            attackedValuables++;
            forkTargets.push(tpt);
          }
        }
      };

      const centerSquares = [0x33, 0x34, 0x43, 0x44]; // d4, e4, d5, e5
      let controlsCenter = centerSquares.indexOf(d.to) !== -1;

      if (pt === KNIGHT) {
        for (let i = 0; i < 8; i++) {
          const sq = d.to + KNIGHT_DIRS[i];
          if ((sq & 0x88) === 0) {
            addAttack(sq);
            if (centerSquares.indexOf(sq) !== -1) controlsCenter = true;
          }
        }
      } else if (pt === BISHOP || pt === ROOK || pt === QUEEN) {
        const dirs = pt === BISHOP ? BISHOP_DIRS : (pt === ROOK ? ROOK_DIRS : QUEEN_DIRS);
        for (let i = 0; i < dirs.length; i++) {
          let sq = d.to + dirs[i];
          let firstEnemy = null;
          while ((sq & 0x88) === 0) {
            if (centerSquares.indexOf(sq) !== -1 && !firstEnemy) controlsCenter = true;
            const occ = this.board[sq];
            if (occ) {
              if (!firstEnemy) {
                addAttack(sq);
                if ((occ & 8) === them && (occ & 7) !== KING && (occ & 7) !== QUEEN) {
                  firstEnemy = occ & 7;
                } else {
                  break;
                }
              } else {
                if ((occ & 8) === them && ((occ & 7) === KING || PIECE_VALUES[occ & 7] > PIECE_VALUES[firstEnemy])) {
                  if (!createsPin) createsPin = { pinnedPt: firstEnemy, behindPt: occ & 7 };
                }
                break;
              }
            }
            sq += dirs[i];
          }
        }
      } else if (pt === PAWN) {
        const pDir = us === WHITE ? 16 : -16;
        for (const df of [-1, 1]) {
          const sq = d.to + pDir + df;
          if ((sq & 0x88) === 0) {
            addAttack(sq);
            if (centerSquares.indexOf(sq) !== -1) controlsCenter = true;
          }
        }
      }

      // Check if moved piece is left hanging
      const oppAtt = this.getAttackersSorted(d.to, them);
      const ourDef = this.getAttackersSorted(d.to, us);
      const selfHanging = pt !== KING && oppAtt.length > 0 && (ourDef.length === 0 || oppAtt[0] < PIECE_VALUES[pt]);

      // Check if another friendly piece was left hanging OR saved by this move
      let hungOtherPt = 0;
      let hungOtherAlg = '';
      let savedFriendlyPt = 0;
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = this.board[sq];
          if (!p || (p & 8) !== us) continue;
          const ppt = p & 7;
          if (ppt < KNIGHT || ppt > QUEEN || sq === d.to) continue;
          const oa = this.getAttackersSorted(sq, them);
          const od = this.getAttackersSorted(sq, us);
          const isHungNow = oa.length > 0 && (od.length === 0 || oa[0] < PIECE_VALUES[ppt]);
          if (isHungNow && !hangingBefore.has(sq) && PIECE_VALUES[ppt] > PIECE_VALUES[hungOtherPt]) {
            hungOtherPt = ppt;
            hungOtherAlg = sqToAlg(sq);
          } else if (!isHungNow && hangingBefore.has(sq) && PIECE_VALUES[ppt] > PIECE_VALUES[savedFriendlyPt]) {
            savedFriendlyPt = ppt;
          }
        }
      }

      // Positional motifs: development, rook on open/semi-open file, passed pawn push
      const fromRank = d.from >> 4;
      const developsPiece = (movedPt === KNIGHT || movedPt === BISHOP) &&
        ((us === WHITE && fromRank === 0) || (us === BLACK && fromRank === 7));

      let rookOpenFile = null;
      if (pt === ROOK) {
        const destF = d.to & 7;
        let ownPawns = 0, oppPawns = 0;
        for (let rr = 1; rr <= 6; rr++) {
          const fp = this.board[(rr << 4) | destF];
          if (fp === (us | PAWN)) ownPawns++;
          else if (fp === (them | PAWN)) oppPawns++;
        }
        if (ownPawns === 0) rookOpenFile = oppPawns === 0 ? 'open' : 'semi';
      }

      let passedPawnPush = false;
      if (movedPt === PAWN && !d.promo) {
        const destF = d.to & 7;
        const destR = d.to >> 4;
        let blocked = false;
        for (let ff = Math.max(0, destF - 1); ff <= Math.min(7, destF + 1); ff++) {
          if (us === WHITE) {
            for (let rr = destR + 1; rr <= 6; rr++) {
              if (this.board[(rr << 4) | ff] === (them | PAWN)) { blocked = true; break; }
            }
          } else {
            for (let rr = destR - 1; rr >= 1; rr--) {
              if (this.board[(rr << 4) | ff] === (them | PAWN)) { blocked = true; break; }
            }
          }
          if (blocked) break;
        }
        if (!blocked && ((us === WHITE && destR >= 4) || (us === BLACK && destR <= 3))) {
          passedPawnPush = true;
        }
      }

      this.undoMoveRaw();
      return {
        movedPt,
        toAlg: sqToAlg(d.to),
        capturedPt: d.captured ? (d.captured & 7) : 0,
        promoPt: d.promo || 0,
        castleSide: (d.flags & FLAG_CASTLE) ? ((d.to & 7) === 6 ? 'short' : 'long') : null,
        isFork: attackedValuables >= 2,
        forkTargets,
        createsPin,
        givesCheck,
        isCheckmate: isMate,
        isCapture: !!d.captured,
        hangingCapture: capWasUndefended,
        leavesSelfHanging: selfHanging || hungOtherPt > 0,
        selfHung: selfHanging,
        hungPiecePt: selfHanging ? pt : hungOtherPt,
        hungPieceAlg: selfHanging ? sqToAlg(d.to) : hungOtherAlg,
        savedFriendlyPt,
        developsPiece,
        controlsCenter,
        rookOpenFile,
        passedPawnPush,
        isPromotion: !!d.promo,
        isCastle: !!(d.flags & FLAG_CASTLE)
      };
    }

    getAttackersSorted(sq, color) {
      const vals = [];
      const pawnDir = color === WHITE ? -16 : 16;
      for (const df of [-1, 1]) {
        const psq = sq + pawnDir + df;
        if ((psq & 0x88) === 0 && this.board[psq] === (color | PAWN)) vals.push(PIECE_VALUES[PAWN]);
      }
      for (let i = 0; i < 8; i++) {
        const nsq = sq + KNIGHT_DIRS[i];
        if ((nsq & 0x88) === 0 && this.board[nsq] === (color | KNIGHT)) vals.push(PIECE_VALUES[KNIGHT]);
      }
      for (let i = 0; i < 4; i++) {
        let cur = sq + BISHOP_DIRS[i];
        while ((cur & 0x88) === 0) {
          const p = this.board[cur];
          if (p) {
            if (p === (color | BISHOP)) vals.push(PIECE_VALUES[BISHOP]);
            else if (p === (color | QUEEN)) vals.push(PIECE_VALUES[QUEEN]);
            break;
          }
          cur += BISHOP_DIRS[i];
        }
      }
      for (let i = 0; i < 4; i++) {
        let cur = sq + ROOK_DIRS[i];
        while ((cur & 0x88) === 0) {
          const p = this.board[cur];
          if (p) {
            if (p === (color | ROOK)) vals.push(PIECE_VALUES[ROOK]);
            else if (p === (color | QUEEN)) vals.push(PIECE_VALUES[QUEEN]);
            break;
          }
          cur += ROOK_DIRS[i];
        }
      }
      for (let i = 0; i < 8; i++) {
        const ksq = sq + QUEEN_DIRS[i];
        if ((ksq & 0x88) === 0 && this.board[ksq] === (color | KING)) vals.push(PIECE_VALUES[KING]);
      }
      vals.sort((a, b) => a - b);
      return vals;
    }
  }

  // ==================== ECO OPENING BOOK ====================
  // Indexed by position key (first 4 FEN fields) AND fallback move sequence
  const ECO_LINE_DATA = [
    ['A00', 'Uncommon Opening', '1. g4', '1. a3', '1. h3', '1. Na3', '1. Nh3', '1. b4'],
    ['A00', "Polish (Sokolsky) Opening", '1. b4'],
    ['A00', "Grob's Attack", '1. g4'],
    ['A00', 'Benko Opening', '1. g3'],
    ['A01', 'Nimzo-Larsen Attack', '1. b3'],
    ['A02', "Bird's Opening", '1. f4'],
    ['A04', 'Réti Opening', '1. Nf3'],
    ['A04', 'Réti Opening: Sicilian Invitation', '1. Nf3 c5'],
    ['A04', 'Réti Opening: Queenside Fianchetto', '1. Nf3 b6'],
    ['A04', 'Réti Opening: Queenside Fianchetto Variation', '1. Nf3 b6 2. d4 Bb7'],
    ['A05', 'Réti Opening: King\'s Indian Attack', '1. Nf3 Nf6'],
    ['A06', 'Réti Opening: Tennison / Nimzowitsch', '1. Nf3 d5'],
    ['A09', 'Réti Opening: Advance Variation', '1. Nf3 d5 2. c4'],
    ['A10', 'English Opening', '1. c4'],
    ['A13', 'English Opening: Agincourt Defense', '1. c4 e6'],
    ['A15', 'English Opening: Anglo-Indian Defense', '1. c4 Nf6'],
    ['A20', 'English Opening: King\'s English', '1. c4 e5'],
    ['A40', "Queen's Pawn Opening", '1. d4'],
    ['A40', 'English Defense', '1. d4 b6'],
    ['A40', 'Modern Defense', '1. d4 g6'],
    ['A41', 'Old Indian / Wade Defense', '1. d4 d6'],
    ['A43', 'Old Benoni Defense', '1. d4 c5'],
    ['A45', 'Trompowsky Attack', '1. d4 Nf6 2. Bg5'],
    ['A46', "Queen's Pawn: Torre Attack", '1. d4 Nf6 2. Nf3 e6 3. Bg5'],
    ['A48', 'London System / East Indian', '1. d4 Nf6 2. Nf3 g6'],
    ['A50', 'Indian Defense', '1. d4 Nf6 2. c4'],
    ['A53', 'Old Indian Defense', '1. d4 Nf6 2. c4 d6'],
    ['A57', 'Benko Gambit', '1. d4 Nf6 2. c4 c5 3. d5 b5'],
    ['A60', 'Benoni Defense', '1. d4 Nf6 2. c4 c5 3. d5 e6'],
    ['A80', 'Dutch Defense', '1. d4 f5'],
    ['B00', "King's Pawn Opening", '1. e4'],
    ['B00', 'Owen Defense', '1. e4 b6'],
    ['B01', 'Scandinavian Defense', '1. e4 d5'],
    ['B01', 'Scandinavian Defense: Modern', '1. e4 d5 2. exd5 Nf6'],
    ['B01', 'Scandinavian Defense: Mieses-Kotroc', '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5'],
    ['B02', "Alekhine's Defense", '1. e4 Nf6'],
    ['B06', 'Modern Defense', '1. e4 g6'],
    ['B07', 'Pirc Defense', '1. e4 d6 2. d4 Nf6 3. Nc3'],
    ['B10', 'Caro-Kann Defense', '1. e4 c6'],
    ['B12', 'Caro-Kann Defense: Advance Variation', '1. e4 c6 2. d4 d5 3. e5'],
    ['B13', 'Caro-Kann Defense: Exchange Variation', '1. e4 c6 2. d4 d5 3. exd5 cxd5'],
    ['B18', 'Caro-Kann Defense: Classical Variation', '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5'],
    ['B20', 'Sicilian Defense', '1. e4 c5'],
    ['B21', 'Sicilian Defense: Smith-Morra Gambit', '1. e4 c5 2. d4 cxd4 3. c3'],
    ['B22', 'Sicilian Defense: Alapin Variation', '1. e4 c5 2. c3'],
    ['B23', 'Sicilian Defense: Closed', '1. e4 c5 2. Nc3'],
    ['B30', 'Sicilian Defense: Old Sicilian', '1. e4 c5 2. Nf3 Nc6'],
    ['B33', 'Sicilian Defense: Sveshnikov Variation', '1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5'],
    ['B40', 'Sicilian Defense: French Variation', '1. e4 c5 2. Nf3 e6'],
    ['B50', 'Sicilian Defense: Open', '1. e4 c5 2. Nf3 d6'],
    ['B70', 'Sicilian Defense: Dragon Variation', '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6'],
    ['B80', 'Sicilian Defense: Scheveningen', '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e6'],
    ['B90', 'Sicilian Defense: Najdorf Variation', '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6'],
    ['C00', 'French Defense', '1. e4 e6'],
    ['C02', 'French Defense: Advance Variation', '1. e4 e6 2. d4 d5 3. e5'],
    ['C03', 'French Defense: Tarrasch Variation', '1. e4 e6 2. d4 d5 3. Nd2'],
    ['C11', 'French Defense: Classical / Steinitz', '1. e4 e6 2. d4 d5 3. Nc3 Nf6'],
    ['C15', 'French Defense: Winawer Variation', '1. e4 e6 2. d4 d5 3. Nc3 Bb4'],
    ['C20', "King's Pawn Game", '1. e4 e5'],
    ['C21', 'Center Game / Danish Gambit', '1. e4 e5 2. d4 exd4'],
    ['C23', "Bishop's Opening", '1. e4 e5 2. Bc4'],
    ['C25', 'Vienna Game', '1. e4 e5 2. Nc3'],
    ['C30', "King's Gambit", '1. e4 e5 2. f4'],
    ['C40', "King's Knight Opening", '1. e4 e5 2. Nf3'],
    ['C41', 'Philidor Defense', '1. e4 e5 2. Nf3 d6'],
    ['C42', "Petrov's Defense", '1. e4 e5 2. Nf3 Nf6'],
    ['C44', "King's Knight: Ponziani / Scotch", '1. e4 e5 2. Nf3 Nc6'],
    ['C45', 'Scotch Game', '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4'],
    ['C46', 'Three Knights Game', '1. e4 e5 2. Nf3 Nc6 3. Nc3'],
    ['C47', 'Four Knights Game', '1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6'],
    ['C50', 'Italian Game', '1. e4 e5 2. Nf3 Nc6 3. Bc4'],
    ['C50', 'Italian Game: Giuoco Piano', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5'],
    ['C51', 'Italian Game: Evans Gambit', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4'],
    ['C55', 'Italian Game: Two Knights Defense', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6'],
    ['C57', 'Italian Game: Fried Liver / Traxler', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5'],
    ['C60', 'Ruy Lopez (Spanish Opening)', '1. e4 e5 2. Nf3 Nc6 3. Bb5'],
    ['C65', 'Ruy Lopez: Berlin Defense', '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6'],
    ['C70', 'Ruy Lopez: Morphy Defense', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4'],
    ['C78', 'Ruy Lopez: Morphy Defense, Arkhangelsk / Closed', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O'],
    ['C88', 'Ruy Lopez: Closed, Marshall / Anti-Marshall', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3'],
    ['D00', 'London System', '1. d4 d5 2. Bf4'],
    ['D02', 'London System (2. Nf3)', '1. d4 d5 2. Nf3 Nf6 3. Bf4'],
    ['D06', "Queen's Gambit", '1. d4 d5 2. c4'],
    ['D07', "Queen's Gambit Declined: Chigorin Defense", '1. d4 d5 2. c4 Nc6'],
    ['D10', 'Slav Defense', '1. d4 d5 2. c4 c6'],
    ['D15', 'Slav Defense: Main Line', '1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3'],
    ['D20', "Queen's Gambit Accepted", '1. d4 d5 2. c4 dxc4'],
    ['D30', "Queen's Gambit Declined", '1. d4 d5 2. c4 e6'],
    ['D35', "Queen's Gambit Declined: Exchange Variation", '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5'],
    ['D43', 'Semi-Slav Defense', '1. d4 d5 2. c4 e6 3. Nf3 Nf6 4. Nc3 c6'],
    ['D50', "Queen's Gambit Declined: Modern", '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5'],
    ['D80', 'Grünfeld Defense', '1. d4 Nf6 2. c4 g6 3. Nc3 d5'],
    ['D85', 'Grünfeld Defense: Exchange Variation', '1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4'],
    ['E00', 'Catalan Opening', '1. d4 Nf6 2. c4 e6 3. g3'],
    ['E11', 'Bogo-Indian Defense', '1. d4 Nf6 2. c4 e6 3. Nf3 Bb4+'],
    ['E12', "Queen's Indian Defense", '1. d4 Nf6 2. c4 e6 3. Nf3 b6'],
    ['E20', 'Nimzo-Indian Defense', '1. d4 Nf6 2. c4 e6 3. Nc3 Bb4'],
    ['E60', "King's Indian Defense", '1. d4 Nf6 2. c4 g6'],
    ['E70', "King's Indian Defense: Classical", '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6']
  ];

  const ECO_POS_MAP = new Map();
  (function buildEcoMap() {
    const sourceLines = (global.ChessOpenings && global.ChessOpenings.ECO_LINES)
      ? global.ChessOpenings.ECO_LINES
      : ECO_LINE_DATA;
    const intermediates = [];
    for (let i = 0; i < sourceLines.length; i++) {
      const entry = sourceLines[i];
      const eco = entry[0], name = entry[1];
      for (let j = 2; j < entry.length; j++) {
        const b = new ChessBoard();
        const tokens = entry[j].replace(/\d+\.\s*/g, '').trim().split(/\s+/);
        let ok = true;
        const stepKeys = [];
        for (const tok of tokens) {
          if (!tok) continue;
          if (!b.makeMove(tok)) { ok = false; break; }
          stepKeys.push(b.getPositionKey());
        }
        if (ok && stepKeys.length > 0) {
          ECO_POS_MAP.set(stepKeys[stepKeys.length - 1], { eco, name });
          for (let k = 0; k < stepKeys.length - 1; k++) {
            intermediates.push({ key: stepKeys[k], eco, name });
          }
        }
      }
    }
    for (let i = 0; i < intermediates.length; i++) {
      const it = intermediates[i];
      if (!ECO_POS_MAP.has(it.key)) {
        ECO_POS_MAP.set(it.key, { eco: it.eco, name: it.name });
      }
    }
  })();

  function lookupOpening(board) {
    return ECO_POS_MAP.get(board.getPositionKey()) || null;
  }

  // ==================== PGN & CHESS.COM HTML PARSERS ====================
  function tokenizePgnMoves(body) {
    const tokens = [];
    let i = 0, len = body.length;
    while (i < len) {
      const ch = body[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '{') {
        const end = body.indexOf('}', i + 1);
        const comment = end === -1 ? body.slice(i + 1) : body.slice(i + 1, end);
        tokens.push({ type: 'comment', value: comment.trim() });
        i = end === -1 ? len : end + 1;
      } else if (ch === ';') {
        const end = body.indexOf('\n', i + 1);
        const comment = end === -1 ? body.slice(i + 1) : body.slice(i + 1, end);
        tokens.push({ type: 'comment', value: comment.trim() });
        i = end === -1 ? len : end + 1;
      } else if (ch === '(') {
        tokens.push({ type: 'var_start' });
        i++;
      } else if (ch === ')') {
        tokens.push({ type: 'var_end' });
        i++;
      } else if (ch === '$') {
        let j = i + 1;
        while (j < len && /\d/.test(body[j])) j++;
        tokens.push({ type: 'nag', value: body.slice(i, j) });
        i = j;
      } else {
        let j = i;
        while (j < len && !/[\s{}();]/.test(body[j])) j++;
        const word = body.slice(i, j);
        if (word === '1-0' || word === '0-1' || word === '1/2-1/2' || word === '*') {
          tokens.push({ type: 'result', value: word });
        } else if (/^\d+\.+$/.test(word)) {
          // move number like "1." or "12..."
        } else {
          // Handle inline "1.e4" without space
          const m = word.match(/^\d+\.+(.+)$/);
          tokens.push({ type: 'san', value: m ? m[1] : word });
        }
        i = j;
      }
    }
    return tokens;
  }

  function parseClkComment(comment) {
    const m = comment.match(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/);
    if (m) {
      return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
    }
    const m2 = comment.match(/\[%clk\s+(\d+):(\d+(?:\.\d+)?)\]/);
    if (m2) {
      return parseInt(m2[1], 10) * 60 + parseFloat(m2[2]);
    }
    return null;
  }

  function splitPgnGames(pgnText) {
    const clean = String(pgnText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
    if (!clean) return [];
    const lines = clean.split('\n');
    const games = [];
    let current = [];
    let seenMoves = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const isHeader = /^\s*\[[A-Za-z0-9_]+\s+"[^"]*"\]\s*$/.test(line);
      if (isHeader && seenMoves && current.length > 0) {
        const chunk = current.join('\n').trim();
        if (chunk) games.push(chunk);
        current = [line];
        seenMoves = false;
      } else {
        current.push(line);
        if (!isHeader && line.trim() !== '' && !/^\s*;/.test(line)) {
          seenMoves = true;
        }
      }
    }
    const lastChunk = current.join('\n').trim();
    if (lastChunk) games.push(lastChunk);
    return games.length ? games : [clean];
  }

  function parsePgn(pgnText) {
    const headers = {};
    const lines = String(pgnText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
    const bodyLines = [];
    for (const line of lines) {
      const hm = line.match(/^\s*\[([A-Za-z0-9_]+)\s+"(.*)"\]\s*$/);
      if (hm) {
        headers[hm[1]] = hm[2];
      } else {
        bodyLines.push(line);
      }
    }
    const startFen = headers.FEN || START_FEN;
    const tokens = tokenizePgnMoves(bodyLines.join('\n'));
    const board = new ChessBoard(startFen);

    let root = {
      id: 'root',
      ply: 0,
      san: null,
      uci: null,
      fen: board.getFen(),
      turn: board.turn,
      parent: null,
      children: [],
      comment: ''
    };

    const stack = [{ node: root, fen: startFen }];
    let cur = root;
    let lastAdded = root;
    let result = headers.Result || '*';
    let idCounter = 1;

    // For variation support: we track branch stacks cleanly
    const varStack = [];

    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (tok.type === 'result') {
        result = tok.value;
      } else if (tok.type === 'comment') {
        const clk = parseClkComment(tok.value);
        if (clk !== null && cur !== root) cur.clockSec = clk;
        const cleanComment = tok.value.replace(/\[%[^\]]*\]/g, '').trim();
        if (cleanComment) cur.comment = cur.comment ? (cur.comment + ' ' + cleanComment) : cleanComment;
      } else if (tok.type === 'nag') {
        cur.nag = tok.value;
      } else if (tok.type === 'var_start') {
        // Variation branches from the parent of `cur` (alternative to `cur`)
        const anchor = cur.parent || root;
        varStack.push({ resumeNode: cur, resumeFen: board.getFen() });
        cur = anchor;
        board.loadFen(anchor.fen);
      } else if (tok.type === 'var_end') {
        const saved = varStack.pop();
        if (saved) {
          cur = saved.resumeNode;
          board.loadFen(saved.resumeFen);
        }
      } else if (tok.type === 'san') {
        const res = board.makeMove(tok.value);
        if (!res) continue;
        const node = {
          id: 'n' + (idCounter++),
          ply: cur.ply + 1,
          san: res.san,
          uci: res.uci,
          from: res.from,
          to: res.to,
          piece: res.piece,
          captured: res.captured,
          promo: res.promo,
          flags: res.flags,
          inCheck: res.inCheck,
          isCheckmate: res.isCheckmate,
          fen: res.fen,
          turn: board.turn,
          parent: cur,
          children: [],
          comment: ''
        };
        cur.children.push(node);
        cur = node;
        lastAdded = node;
      }
    }

    // Parse TimeControl header e.g. "300" or "300+0" or "180+2"
    let baseTimeSec = 300, incSec = 0;
    if (headers.TimeControl) {
      const tc = headers.TimeControl.match(/^(\d+)(?:\+(\d+))?$/);
      if (tc) {
        baseTimeSec = parseInt(tc[1], 10);
        incSec = tc[2] ? parseInt(tc[2], 10) : 0;
      }
    }

    // Derive timeSpentSec if clockSec exists on main line
    const mainLine = getMainLineNodes(root);
    let prevWClk = baseTimeSec, prevBClk = baseTimeSec;
    for (let i = 0; i < mainLine.length; i++) {
      const node = mainLine[i];
      if (typeof node.clockSec === 'number') {
        if (node.ply % 2 === 1) {
          node.timeSpentSec = Math.max(0.1, +(prevWClk - node.clockSec + incSec).toFixed(1));
          prevWClk = node.clockSec;
        } else {
          node.timeSpentSec = Math.max(0.1, +(prevBClk - node.clockSec + incSec).toFixed(1));
          prevBClk = node.clockSec;
        }
      }
    }

    return {
      headers,
      white: headers.White || 'Blancas',
      whiteElo: headers.WhiteElo || '',
      black: headers.Black || 'Negras',
      blackElo: headers.BlackElo || '',
      timeControl: headers.TimeControl || '',
      baseTimeSec,
      incSec,
      result,
      opening: headers.Opening || '',
      eco: headers.ECO || '',
      startFen,
      root,
      source: 'pgn'
    };
  }

  function parseChessComHtml(htmlStr) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlStr, 'text/html');

    // Players & clocks
    function extractPlayer(selector) {
      const el = doc.querySelector(selector);
      if (!el) return null;
      const usernameEl = el.querySelector('.cc-user-username-component') || el.querySelector('[class*="username"]');
      const ratingEl = el.querySelector('.cc-user-rating-component') || el.querySelector('[class*="rating"]');
      const clockEl = el.querySelector('.clock-time-monospace');
      const clockBox = el.querySelector('.clock-component');
      const avatarImg = el.querySelector('.cc-avatar-img');
      const isWhite = clockBox ? clockBox.classList.contains('clock-white') : selector.includes('bottom');
      const isBlack = clockBox ? clockBox.classList.contains('clock-black') : selector.includes('top');
      let username = usernameEl ? usernameEl.textContent.trim() : (isWhite ? 'White' : 'Black');
      let rating = ratingEl ? ratingEl.textContent.replace(/[()]/g, '').trim() : '';
      let clockText = clockEl ? clockEl.textContent.trim() : '';
      return {
        username,
        rating,
        clockText,
        color: isBlack && !isWhite ? 'b' : 'w',
        avatarSrc: avatarImg ? avatarImg.getAttribute('src') : ''
      };
    }

    const topP = extractPlayer('#board-layout-player-top');
    const botP = extractPlayer('#board-layout-player-bottom');
    const whiteP = (botP && botP.color === 'w') ? botP : (topP || { username: 'White', rating: '', clockText: '' });
    const blackP = (topP && topP.color === 'b') ? topP : (botP || { username: 'Black', rating: '', clockText: '' });

    // Time control heuristic from "New X min" button
    let baseTimeSec = 300, incSec = 0, timeControl = '5 min';
    const newBtn = doc.querySelector('[aria-label^="New "]') || doc.querySelector('.new-game-buttons-label');
    if (newBtn) {
      const txt = newBtn.textContent.trim();
      const mm = txt.match(/(\d+)\s*min/i);
      const sm = txt.match(/(\d+)\s*\|\s*(\d+)/);
      if (sm) {
        baseTimeSec = parseInt(sm[1], 10) * 60;
        incSec = parseInt(sm[2], 10);
        timeControl = `${sm[1]}|${sm[2]}`;
      } else if (mm) {
        baseTimeSec = parseInt(mm[1], 10) * 60;
        timeControl = `${mm[1]} min`;
      }
    }

    const openingEl = doc.querySelector('.eco-opening-name');
    const opening = openingEl ? openingEl.textContent.trim() : '';
    const resultEl = doc.querySelector('.game-result');
    let result = resultEl ? resultEl.textContent.trim() : '*';

    // Extract moves & timestamps (supports multiple Chess.com HTML structures + embedded PGN fallback)
    const rawMoveEls = Array.from(doc.querySelectorAll(
      'wc-simple-move-list .node[data-node], wc-simple-move-list [data-ply].node, .move-list .node[data-node], .move-list [data-ply].node, .main-line-row .node'
    ));
    const moveNodes = rawMoveEls.filter((el) => !el.closest('.variation, .secondary-variation, .move-list-variation, .variation-moves'));

    const timeEls = Array.from(doc.querySelectorAll(
      'wc-simple-move-list [data-move-list-el="timestamp"], .move-list [data-move-list-el="timestamp"], .move-time[data-ply]'
    ));
    const timeByPly = {};
    for (const te of timeEls) {
      const ply = parseInt(te.getAttribute('data-ply'), 10);
      const dt = parseInt(te.getAttribute('data-time'), 10);
      if (!isNaN(ply) && !isNaN(dt)) {
        timeByPly[ply] = dt / 10.0;
      }
    }

    const extractNodeSan = (el) => {
      const target = el.querySelector('.node-highlight-content, .move-text-component') || el;
      const figUnicode = { '♘': 'N', '♞': 'N', '♗': 'B', '♝': 'B', '♖': 'R', '♜': 'R', '♕': 'Q', '♛': 'Q', '♔': 'K', '♚': 'K' };
      const classToPiece = (cls) => {
        if (!cls) return '';
        if (cls.includes('knight')) return 'N';
        if (cls.includes('bishop')) return 'B';
        if (cls.includes('rook')) return 'R';
        if (cls.includes('queen')) return 'Q';
        if (cls.includes('king')) return 'K';
        return '';
      };
      const collect = (node) => {
        if (node.nodeType === 3) return node.nodeValue || '';
        if (node.nodeType !== 1) return '';
        if (node.matches && node.matches('[data-move-list-el="timestamp"], .move-time, .timestamp, .move-number, [class*="classification"], [class*="annotation"]')) {
          return '';
        }
        if (node.hasAttribute('data-figurine')) {
          return node.getAttribute('data-figurine') || '';
        }
        if (node.classList && node.classList.contains('icon-font-chess')) {
          return classToPiece(node.className);
        }
        let acc = '';
        for (let c = 0; c < node.childNodes.length; c++) {
          acc += collect(node.childNodes[c]);
        }
        return acc;
      };
      let txt = collect(target).replace(/\s+/g, '').trim();
      txt = txt.replace(/^\d+\.+/, '').replace(/[♘♞♗♝♖♜♕♛♔♚]/g, (ch) => figUnicode[ch] || '');
      txt = txt.replace(/^([NBRQK])\1/, '$1');
      return txt;
    };

    const board = new ChessBoard(START_FEN);
    const root = {
      id: 'root',
      ply: 0,
      san: null,
      uci: null,
      fen: board.getFen(),
      turn: board.turn,
      parent: null,
      children: [],
      comment: ''
    };
    let cur = root;
    let idCounter = 1;
    let wClock = baseTimeSec, bClock = baseTimeSec;

    for (let i = 0; i < moveNodes.length; i++) {
      const el = moveNodes[i];
      const sanAttempt = extractNodeSan(el);
      if (!sanAttempt) continue;
      const res = board.makeMove(sanAttempt);
      if (!res) continue;

      const ply = cur.ply + 1;
      const spent = timeByPly[ply] !== undefined ? timeByPly[ply] : null;
      let clockSec = null;
      if (spent !== null) {
        if (ply % 2 === 1) {
          wClock = Math.max(0, +(wClock - spent + incSec).toFixed(1));
          clockSec = wClock;
        } else {
          bClock = Math.max(0, +(bClock - spent + incSec).toFixed(1));
          clockSec = bClock;
        }
      }

      const node = {
        id: 'n' + (idCounter++),
        ply,
        san: res.san,
        uci: res.uci,
        from: res.from,
        to: res.to,
        piece: res.piece,
        captured: res.captured,
        promo: res.promo,
        flags: res.flags,
        inCheck: res.inCheck,
        isCheckmate: res.isCheckmate,
        fen: res.fen,
        turn: board.turn,
        timeSpentSec: spent,
        clockSec,
        parent: cur,
        children: [],
        comment: ''
      };
      cur.children.push(node);
      cur = node;
    }

    if (cur === root) {
      // Fallback: extract embedded PGN from textarea, data-pgn, or script JSON inside saved HTML
      let embeddedPgn = '';
      const pgnAttrEl = doc.querySelector('[data-pgn], textarea.pgn, .pgn textarea');
      if (pgnAttrEl) {
        embeddedPgn = pgnAttrEl.getAttribute('data-pgn') || pgnAttrEl.value || pgnAttrEl.textContent || '';
      }
      if (!embeddedPgn) {
        const mJson = htmlStr.match(/"pgn"\s*:\s*"((?:[^"\\]|\\.)+)"/);
        if (mJson && mJson[1]) {
          embeddedPgn = mJson[1]
            .replace(/\\r\\n/g, '\n')
            .replace(/\\n/g, '\n')
            .replace(/\\"/g, '"')
            .replace(/\\\//g, '/')
            .replace(/\\u002[fF]/g, '/');
        }
      }
      if (!embeddedPgn) {
        const mBlock = htmlStr.match(/(\[Event\s+"[^"]*"\][\s\S]{20,12000}?(?:1-0|0-1|1\/2-1\/2|\*))/);
        if (mBlock && mBlock[1]) embeddedPgn = mBlock[1];
      }
      if (embeddedPgn) {
        const pgnParsed = parsePgn(embeddedPgn);
        if (getMainLineNodes(pgnParsed.root).length > 0) {
          if (!pgnParsed.whiteAvatar && whiteP.avatarSrc) pgnParsed.whiteAvatar = whiteP.avatarSrc;
          if (!pgnParsed.blackAvatar && blackP.avatarSrc) pgnParsed.blackAvatar = blackP.avatarSrc;
          if (!pgnParsed.opening && opening) pgnParsed.opening = opening;
          pgnParsed.source = 'chesscom-html';
          return pgnParsed;
        }
      }
    }

    if (cur.isCheckmate) {
      result = cur.ply % 2 === 1 ? '1-0' : '0-1';
    }

    return {
      headers: {
        Event: 'Chess.com Live Chess',
        Site: 'Chess.com',
        White: whiteP.username,
        Black: blackP.username,
        WhiteElo: whiteP.rating,
        BlackElo: blackP.rating,
        TimeControl: `${baseTimeSec}+${incSec}`,
        Result: result,
        Opening: opening
      },
      white: whiteP.username,
      whiteElo: whiteP.rating,
      whiteAvatar: whiteP.avatarSrc,
      black: blackP.username,
      blackElo: blackP.rating,
      blackAvatar: blackP.avatarSrc,
      timeControl,
      baseTimeSec,
      incSec,
      result,
      opening,
      eco: '',
      startFen: START_FEN,
      root,
      source: 'chesscom-html'
    };
  }

  function getMainLineNodes(root) {
    const arr = [];
    let cur = root;
    while (cur && cur.children && cur.children.length > 0) {
      cur = cur.children[0];
      arr.push(cur);
    }
    return arr;
  }

  function exportAnnotatedPgn(game) {
    const lines = [];
    const h = Object.assign({
      Event: 'Chess Game Analysis',
      Site: 'Local Game Analyzer',
      White: game.white || 'White',
      Black: game.black || 'Black',
      Result: game.result || '*'
    }, game.headers || {});
    if (game.whiteElo) h.WhiteElo = game.whiteElo;
    if (game.blackElo) h.BlackElo = game.blackElo;
    if (game.opening) h.Opening = game.opening;
    if (game.eco) h.ECO = game.eco;
    if (game.startFen && game.startFen !== START_FEN) {
      h.SetUp = '1';
      h.FEN = game.startFen;
    }
    for (const [k, v] of Object.entries(h)) {
      if (v !== undefined && v !== '') lines.push(`[${k} "${String(v).replace(/"/g, "'")}"]`);
    }
    lines.push('');

    function formatMoves(node, forceMoveNum) {
      let out = '';
      let cur = node;
      let needNum = forceMoveNum;
      while (cur && cur.children && cur.children.length > 0) {
        const main = cur.children[0];
        const moveNo = Math.ceil(main.ply / 2);
        const isWhite = main.ply % 2 === 1;
        if (isWhite) {
          out += moveNo + '. ' + main.san;
        } else if (needNum) {
          out += moveNo + '... ' + main.san;
        } else {
          out += main.san;
        }
        if (main.analysis && main.analysis.nag) {
          out += ' ' + main.analysis.nag;
        }
        const comments = [];
        if (main.analysis && main.analysis.evalText) {
          comments.push(`[%eval ${main.analysis.evalText}]`);
        }
        if (typeof main.clockSec === 'number') {
          const mins = Math.floor(main.clockSec / 60);
          const secs = (main.clockSec % 60).toFixed(1).padStart(4, '0');
          comments.push(`[%clk 0:${String(mins).padStart(2, '0')}:${secs}]`);
        }
        if (main.comment) comments.push(main.comment);
        if (comments.length) out += ' { ' + comments.join(' ') + ' }';
        out += ' ';

        needNum = false;
        // Side variations
        if (cur.children.length > 1) {
          for (let v = 1; v < cur.children.length; v++) {
            const alt = cur.children[v];
            const altMoveNo = Math.ceil(alt.ply / 2);
            const altPrefix = alt.ply % 2 === 1 ? `${altMoveNo}. ` : `${altMoveNo}... `;
            out += '(' + altPrefix + alt.san;
            if (alt.children.length > 0) {
              out += ' ' + formatMoves(alt, true).trim();
            }
            out += ') ';
            needNum = true;
          }
        }
        cur = main;
      }
      return out;
    }

    const movesTxt = formatMoves(game.root, true).trim();
    lines.push((movesTxt ? movesTxt + ' ' : '') + (game.result || '*'));
    return lines.join('\n');
  }

  global.ChessCore = {
    EMPTY, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
    WHITE, BLACK, WP, WN, WB, WR, WQ, WK, BP, BN, BB, BR, BQ, BK,
    FLAG_EP, FLAG_CASTLE, FLAG_PAWN2,
    START_FEN,
    PIECE_CODE_TO_CHAR, PIECE_CODE_TO_ASSET, PIECE_VALUES, PIECE_MATERIAL,
    sqToAlg, algToSq, sqToClassNum, decodeMove, moveToUci,
    ChessBoard, lookupOpening, splitPgnGames, parsePgn, parseChessComHtml,
    getMainLineNodes, exportAnnotatedPgn
  };
})(window);
