/**
 * engine.js
 * Hybrid Elite Analysis Engine:
 * 1) Real Stockfish 19 NNUE (WASM single-threaded via jsDelivr + Blob Worker shim)
 * 2) Stockfish 10 Pure JS fallback (cdnjs)
 * 3) Upgraded 0x88 PeSTO + Mobility + King Safety + Check-Aware Quiescence Local Engine (offline fallback)
 * Supports parallel Worker Pool for fast, high-depth Full Game Review and live Multi-PV (3 lines).
 */
(function (global) {
  'use strict';

  const STOCKFISH_19_BASE = 'https://cdn.jsdelivr.net/npm/stockfish@19/bin/';
  const STOCKFISH_19_JS = STOCKFISH_19_BASE + 'stockfish-19-lite-single.js';
  const STOCKFISH_18_BASE = 'https://cdn.jsdelivr.net/npm/stockfish@18.0.8/bin/';
  const STOCKFISH_18_JS = STOCKFISH_18_BASE + 'stockfish-18-lite-single.js';
  const STOCKFISH_10_JS = 'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js';

  // ==================== UPGRADED BUILT-IN OFFLINE ENGINE ====================
  function localEngineWorkerMain() {
    const EMPTY = 0;
    const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
    const WHITE = 0, BLACK = 8;
    const WR = 4, WP = 1, BP = 9, BR = 12;
    const FLAG_EP = 1, FLAG_CASTLE = 2, FLAG_PAWN2 = 4;
    const CASTLE_WK = 1, CASTLE_WQ = 2, CASTLE_BK = 4, CASTLE_BQ = 8;

    const MATE_SCORE = 30000;
    const MATE_BOUND = 29000;
    const INF = 32000;
    const MAX_PLY = 64;

    const KNIGHT_DIRS = new Int8Array([-33, -31, -18, -14, 14, 18, 31, 33]);
    const BISHOP_DIRS = new Int8Array([-17, -15, 15, 17]);
    const ROOK_DIRS = new Int8Array([-16, -1, 1, 16]);
    const QUEEN_DIRS = new Int8Array([-17, -16, -15, -1, 1, 15, 16, 17]);

    const MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
    const EG_VAL = [0, 94, 281, 297, 512, 936, 0];
    const PHASE_WEIGHT = [0, 0, 1, 1, 2, 4, 0];

    const MG_PAWN = [
       0,  0,  0,  0,  0,  0,  0,  0,
      98,134, 61, 95, 68,126, 34,-11,
      -6,  7, 26, 31, 65, 56, 25,-20,
     -14, 13,  6, 21, 23, 12, 17,-23,
     -27, -2, -5, 12, 17,  6, 10,-25,
     -26, -4, -4,-10,  3,  3, 33,-12,
     -35, -1,-20,-23,-15, 24, 38,-22,
       0,  0,  0,  0,  0,  0,  0,  0
    ];
    const EG_PAWN = [
       0,  0,  0,  0,  0,  0,  0,  0,
     178,173,158,134,147,132,165,187,
      94,100, 85, 67, 56, 53, 82, 84,
      32, 24, 13,  5, -2,  4, 17, 17,
      13,  9, -3, -7, -7, -8,  3, -1,
       4,  7, -6,  1,  0, -5, -1, -8,
      13,  8,  8, 10, 13,  0,  2, -7,
       0,  0,  0,  0,  0,  0,  0,  0
    ];
    const MG_KNIGHT = [
     -167,-89,-34,-49, 61,-97,-15,-107,
      -73,-41, 72, 36, 23, 62,  7, -17,
      -47, 60, 37, 65, 84,129, 73,  44,
       -9, 17, 19, 53, 37, 69, 18,  22,
      -13,  4, 16, 13, 28, 19, 21,  -8,
      -23, -9, 12, 10, 19, 17, 25, -16,
      -29,-53,-12, -3, -1, 18,-14, -19,
     -105,-21,-58,-33,-17,-28,-19, -23
    ];
    const EG_KNIGHT = [
      -58,-38,-13,-28,-31,-27,-63,-99,
      -25, -8,-25, -2, -9,-25,-24,-52,
      -24,-20, 10,  9, -1, -9,-19,-41,
      -17,  3, 22, 22, 22, 11,  8,-18,
      -18, -6, 16, 25, 16, 17,  4,-18,
      -23, -3, -1, 15, 10, -3,-20,-22,
      -42,-20,-10, -5, -2,-20,-23,-44,
      -29,-51,-23,-15,-22,-18,-50,-64
    ];
    const MG_BISHOP = [
      -29,  4,-82,-37,-25,-42,  7, -8,
      -26, 16,-18,-13, 30, 59, 18,-47,
      -16, 37, 43, 40, 35, 50, 37, -2,
       -4,  5, 19, 50, 37, 37,  7, -2,
       -6, 13, 13, 26, 34, 12, 10,  4,
        0, 15, 15, 15, 14, 27, 18, 10,
        4, 15, 16,  0,  7, 21, 33,  1,
      -33, -3,-14,-21,-13,-12,-39,-21
    ];
    const EG_BISHOP = [
      -14,-21,-11, -8,-7, -9,-17,-24,
       -8, -4,  7,-12,-3,-13, -4,-14,
        2, -8,  0, -1,-2,  6,  0,  4,
       -3,  9, 12,  9,14, 10,  3,  2,
       -6,  3, 13, 19, 7, 10, -3, -9,
      -12, -3,  8, 10,13,  3, -7,-15,
      -14,-18, -7, -1, 4, -9,-15,-27,
      -23, -9,-23, -5,-9,-16, -5,-17
    ];
    const MG_ROOK = [
       32, 42, 32, 51, 63,  9, 31, 43,
       27, 32, 58, 62, 80, 67, 26, 44,
       -5, 19, 26, 36, 17, 45, 61, 16,
      -24,-11,  7, 26, 24, 35, -8,-20,
      -36,-26,-12, -1,  9, -7,  6,-23,
      -45,-25,-16,-17,  3,  0, -5,-33,
      -44,-16,-20, -9, -1, 11, -6,-71,
      -19,-13,  1, 17, 16,  7,-37,-26
    ];
    const EG_ROOK = [
       13, 10, 18, 15, 12, 12,  8,  5,
       11, 13, 13, 11,-3,  3,  8,  3,
        7,  7,  7,  5,  4, -3, -5, -3,
        4,  3, 13,  1,  2,  1, -1,  2,
        3,  5,  8,  4, -5, -6, -8,-11,
       -4,  0, -5, -1, -7,-12, -8,-16,
       -6, -6,  0,  2, -9, -9,-11, -3,
       -9,  2,  3, -1, -5,-13,  4,-20
    ];
    const MG_QUEEN = [
      -28,  0, 29, 12, 59, 44, 43, 45,
      -24,-39, -5,  1,-16, 57, 28, 54,
      -13,-17,  7,  8, 29, 56, 47, 57,
      -27,-27,-16,-16, -1, 17, -2,  1,
       -9,-26, -9,-10, -2, -4,  3, -3,
      -14,  2,-11, -2, -5,  2, 14,  5,
      -35, -8, 11,  2,  8, 15, -3,  1,
       -1,-18, -9, 10,-15,-25,-31,-50
    ];
    const EG_QUEEN = [
       -9, 22, 22, 27, 27, 19, 10, 20,
      -17, 20, 32, 41, 58, 25, 30,  0,
      -20,  6,  9, 49, 47, 35, 19,  9,
        3, 22, 24, 45, 57, 40, 57, 36,
      -18, 28, 19, 47, 31, 34, 39, 23,
      -16,-27, 15,  6,  9, 17, 10,  5,
      -22,-23,-30,-16,-16,-23,-36,-32,
      -33,-28,-22,-43, -5,-32,-20,-41
    ];
    const MG_KING = [
      -65, 23, 16,-15,-56,-34,  2, 13,
       29, -1,-20, -7, -8, -4,-38,-29,
       -9, 24,  2,-16,-20,  6, 22,-22,
      -17,-20,-12,-27,-30,-25,-14,-36,
      -49, -1,-27,-39,-46,-44,-33,-51,
      -14,-14,-22,-46,-44,-30,-15,-27,
        1,  7, -8,-64,-43,-16,  9,  8,
      -15, 36, 12,-54,  8,-28, 24, 14
    ];
    const EG_KING = [
      -74,-35,-18,-18,-11, 15,  4,-17,
      -12, 17, 14, 17, 17, 38, 23, 11,
       10, 17, 23, 15, 20, 45, 44, 13,
       -8, 22, 24, 27, 26, 33, 26,  3,
      -18, -4, 21, 24, 27, 23,  9,-11,
      -19, -3, 11, 21, 23, 16,  7, -9,
      -27,-11,  4, 13, 14,  4, -5,-17,
      -53,-33,-21,-10,-14,-14,-24,-50
    ];

    const MG_TABLES = [null, MG_PAWN, MG_KNIGHT, MG_BISHOP, MG_ROOK, MG_QUEEN, MG_KING];
    const EG_TABLES = [null, EG_PAWN, EG_KNIGHT, EG_BISHOP, EG_ROOK, EG_QUEEN, EG_KING];
    const MVV_VAL = [0, 100, 320, 330, 500, 900, 20000];

    const PSQT_MG = new Int32Array(16 * 128);
    const PSQT_EG = new Int32Array(16 * 128);
    for (let pt = 1; pt <= 6; pt++) {
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const wIdx = ((7 - r) << 3) | f;
          const bIdx = (r << 3) | f;
          PSQT_MG[pt * 128 + sq] = MG_VAL[pt] + MG_TABLES[pt][wIdx];
          PSQT_EG[pt * 128 + sq] = EG_VAL[pt] + EG_TABLES[pt][wIdx];
          PSQT_MG[(pt | BLACK) * 128 + sq] = MG_VAL[pt] + MG_TABLES[pt][bIdx];
          PSQT_EG[(pt | BLACK) * 128 + sq] = EG_VAL[pt] + EG_TABLES[pt][bIdx];
        }
      }
    }

    const ZOBRIST_PIECES = new Int32Array(16 * 128 * 2);
    const ZOBRIST_CASTLE = new Int32Array(16 * 2);
    const ZOBRIST_EP = new Int32Array(16 * 2);
    const ZOBRIST_SIDE = new Int32Array(2);
    (function () {
      let s = 0x9E3779B9 | 0;
      function next() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s | 0; }
      for (let i = 0; i < ZOBRIST_PIECES.length; i++) ZOBRIST_PIECES[i] = next();
      for (let i = 0; i < ZOBRIST_CASTLE.length; i++) ZOBRIST_CASTLE[i] = next();
      for (let i = 0; i < ZOBRIST_EP.length; i++) ZOBRIST_EP[i] = next();
      ZOBRIST_SIDE[0] = next(); ZOBRIST_SIDE[1] = next();
    })();

    const TT_SIZE = 1 << 19;
    const TT_MASK = TT_SIZE - 1;
    const TT_EXACT = 1, TT_LOWER = 2, TT_UPPER = 3;
    const ttKeyHi = new Int32Array(TT_SIZE);
    const ttKeyLo = new Int32Array(TT_SIZE);
    const ttDepth = new Int8Array(TT_SIZE);
    const ttFlag = new Uint8Array(TT_SIZE);
    const ttScore = new Int32Array(TT_SIZE);
    const ttMove = new Int32Array(TT_SIZE);

    const board = new Int8Array(128);
    let turn = WHITE, castling = 0, ep = -1, halfmove = 0;
    const kingSq = new Int8Array(16);
    let hashHi = 0, hashLo = 0;

    const moveBuf = new Int32Array(MAX_PLY * 256);
    const scoreBuf = new Int32Array(MAX_PLY * 256);
    const killer1 = new Int32Array(MAX_PLY);
    const killer2 = new Int32Array(MAX_PLY);
    const historyHeuristic = new Int32Array(16 * 128 * 128);

    const uMove = new Int32Array(MAX_PLY + 8);
    const uPiece = new Int8Array(MAX_PLY + 8);
    const uCastle = new Int8Array(MAX_PLY + 8);
    const uEp = new Int8Array(MAX_PLY + 8);
    const uHalf = new Int16Array(MAX_PLY + 8);
    const uHi = new Int32Array(MAX_PLY + 8);
    const uLo = new Int32Array(MAX_PLY + 8);

    const pathHi = new Int32Array(256);
    const pathLo = new Int32Array(256);
    let pathLen = 0;

    const pvTable = new Int32Array(MAX_PLY * MAX_PLY);
    const pvLength = new Int32Array(MAX_PLY);

    let nodes = 0;
    let stopSearch = false;
    let searchDeadline = 0;
    let activeJobId = 0;

    const CHAR_TO_PIECE = { P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6, p: 9, n: 10, b: 11, r: 12, q: 13, k: 14 };

    function algToSq(alg) { return ((alg.charCodeAt(1) - 49) << 4) | (alg.charCodeAt(0) - 97); }
    function sqToAlg(sq) { return String.fromCharCode(97 + (sq & 7)) + String.fromCharCode(49 + (sq >> 4)); }
    function moveToUci(m) {
      const from = m & 0x7f, to = (m >>> 7) & 0x7f, promo = (m >>> 18) & 0xf;
      let s = sqToAlg(from) + sqToAlg(to);
      if (promo) s += ['', '', 'n', 'b', 'r', 'q'][promo];
      return s;
    }

    function loadFen(fen) {
      board.fill(EMPTY);
      kingSq[WHITE] = -1; kingSq[BLACK] = -1;
      const parts = fen.trim().split(/\s+/);
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let f = 0;
        const br = 7 - r;
        const rowStr = rows[r] || '';
        for (let i = 0; i < rowStr.length; i++) {
          const ch = rowStr[i];
          if (ch >= '1' && ch <= '8') f += parseInt(ch, 10);
          else {
            const p = CHAR_TO_PIECE[ch];
            if (p) {
              const sq = (br << 4) | f;
              board[sq] = p;
              if ((p & 7) === KING) kingSq[p & 8] = sq;
              f++;
            }
          }
        }
      }
      turn = parts[1] === 'b' ? BLACK : WHITE;
      castling = 0;
      const cStr = parts[2] || '-';
      if (cStr.indexOf('K') !== -1) castling |= CASTLE_WK;
      if (cStr.indexOf('Q') !== -1) castling |= CASTLE_WQ;
      if (cStr.indexOf('k') !== -1) castling |= CASTLE_BK;
      if (cStr.indexOf('q') !== -1) castling |= CASTLE_BQ;
      ep = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : -1;
      halfmove = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
      computeHash();
    }

    function computeHash() {
      let hi = 0, lo = 0;
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = board[sq];
          if (p) {
            const idx = (p * 128 + sq) * 2;
            hi ^= ZOBRIST_PIECES[idx];
            lo ^= ZOBRIST_PIECES[idx + 1];
          }
        }
      }
      hi ^= ZOBRIST_CASTLE[castling * 2];
      lo ^= ZOBRIST_CASTLE[castling * 2 + 1];
      if (ep !== -1) {
        const ef = ep & 7;
        hi ^= ZOBRIST_EP[ef * 2];
        lo ^= ZOBRIST_EP[ef * 2 + 1];
      }
      if (turn === BLACK) { hi ^= ZOBRIST_SIDE[0]; lo ^= ZOBRIST_SIDE[1]; }
      hashHi = hi; hashLo = lo;
    }

    function isSquareAttacked(sq, byColor) {
      const pawnDir = byColor === WHITE ? -16 : 16;
      const ap = byColor | PAWN;
      let s = sq + pawnDir - 1;
      if ((s & 0x88) === 0 && board[s] === ap) return true;
      s = sq + pawnDir + 1;
      if ((s & 0x88) === 0 && board[s] === ap) return true;
      const an = byColor | KNIGHT;
      for (let i = 0; i < 8; i++) {
        s = sq + KNIGHT_DIRS[i];
        if ((s & 0x88) === 0 && board[s] === an) return true;
      }
      const ak = byColor | KING;
      for (let i = 0; i < 8; i++) {
        s = sq + QUEEN_DIRS[i];
        if ((s & 0x88) === 0 && board[s] === ak) return true;
      }
      const ab = byColor | BISHOP, aq = byColor | QUEEN;
      for (let i = 0; i < 4; i++) {
        const d = BISHOP_DIRS[i]; s = sq + d;
        while ((s & 0x88) === 0) {
          const p = board[s];
          if (p) { if (p === ab || p === aq) return true; break; }
          s += d;
        }
      }
      const ar = byColor | ROOK;
      for (let i = 0; i < 4; i++) {
        const d = ROOK_DIRS[i]; s = sq + d;
        while ((s & 0x88) === 0) {
          const p = board[s];
          if (p) { if (p === ar || p === aq) return true; break; }
          s += d;
        }
      }
      return false;
    }

    function inCheck(side) {
      const k = kingSq[side];
      return k >= 0 && isSquareAttacked(k, side ^ 8);
    }

    function makeMove(m, ply) {
      const from = m & 0x7f, to = (m >>> 7) & 0x7f, captured = (m >>> 14) & 0xf;
      const promo = (m >>> 18) & 0xf, flags = (m >>> 22) & 0xf;
      const us = turn, piece = board[from];
      uMove[ply] = m; uPiece[ply] = piece; uCastle[ply] = castling;
      uEp[ply] = ep; uHalf[ply] = halfmove; uHi[ply] = hashHi; uLo[ply] = hashLo;

      board[from] = EMPTY;
      board[to] = promo ? (us | promo) : piece;
      if ((piece & 7) === KING) kingSq[us] = to;

      if (flags & FLAG_EP) board[us === WHITE ? to - 16 : to + 16] = EMPTY;
      else if (flags & FLAG_CASTLE) {
        if (to === 0x06) { board[0x05] = WR; board[0x07] = EMPTY; }
        else if (to === 0x02) { board[0x03] = WR; board[0x00] = EMPTY; }
        else if (to === 0x76) { board[0x75] = BR; board[0x77] = EMPTY; }
        else if (to === 0x72) { board[0x73] = BR; board[0x70] = EMPTY; }
      }
      if (from === 0x04 || to === 0x04) castling &= ~(CASTLE_WK | CASTLE_WQ);
      if (from === 0x74 || to === 0x74) castling &= ~(CASTLE_BK | CASTLE_BQ);
      if (from === 0x07 || to === 0x07) castling &= ~CASTLE_WK;
      if (from === 0x00 || to === 0x00) castling &= ~CASTLE_WQ;
      if (from === 0x77 || to === 0x77) castling &= ~CASTLE_BK;
      if (from === 0x70 || to === 0x70) castling &= ~CASTLE_BQ;

      ep = (flags & FLAG_PAWN2) ? (us === WHITE ? from + 16 : from - 16) : -1;
      halfmove = ((piece & 7) === PAWN || captured !== EMPTY) ? 0 : halfmove + 1;
      turn = us ^ 8;
      if (inCheck(us)) { unmakeMove(ply); return false; }
      computeHash();
      pathHi[pathLen] = hashHi; pathLo[pathLen] = hashLo; pathLen++;
      return true;
    }

    function unmakeMove(ply) {
      const m = uMove[ply];
      const from = m & 0x7f, to = (m >>> 7) & 0x7f, captured = (m >>> 14) & 0xf, flags = (m >>> 22) & 0xf;
      const us = turn ^ 8;
      turn = us; castling = uCastle[ply]; ep = uEp[ply]; halfmove = uHalf[ply];
      hashHi = uHi[ply]; hashLo = uLo[ply];
      const piece = uPiece[ply];
      board[from] = piece;
      if ((piece & 7) === KING) kingSq[us] = from;
      if (flags & FLAG_EP) {
        board[to] = EMPTY;
        board[us === WHITE ? to - 16 : to + 16] = captured;
      } else {
        board[to] = captured;
        if (flags & FLAG_CASTLE) {
          if (to === 0x06) { board[0x07] = WR; board[0x05] = EMPTY; }
          else if (to === 0x02) { board[0x00] = WR; board[0x03] = EMPTY; }
          else if (to === 0x76) { board[0x77] = BR; board[0x75] = EMPTY; }
          else if (to === 0x72) { board[0x70] = BR; board[0x73] = EMPTY; }
        }
      }
    }

    function unmakeLegal(ply) { pathLen--; unmakeMove(ply); }
    function makeNullMove(ply) {
      uCastle[ply] = castling; uEp[ply] = ep; uHalf[ply] = halfmove; uHi[ply] = hashHi; uLo[ply] = hashLo;
      ep = -1; halfmove++; turn ^= 8; computeHash();
    }
    function unmakeNullMove(ply) {
      turn ^= 8; castling = uCastle[ply]; ep = uEp[ply]; halfmove = uHalf[ply]; hashHi = uHi[ply]; hashLo = uLo[ply];
    }

    function generateMoves(ply, capturesOnly, ttBest) {
      const base = ply * 256;
      let count = 0;
      const us = turn, them = us ^ 8;
      const pushDir = us === WHITE ? 16 : -16;
      const startRank = us === WHITE ? 1 : 6;
      const promoRank = us === WHITE ? 6 : 1;

      function push(m) {
        moveBuf[base + count] = m;
        if (m === ttBest) scoreBuf[base + count] = 10000000;
        else {
          const cap = (m >>> 14) & 0xf, promo = (m >>> 18) & 0xf;
          if (cap || promo) {
            const from = m & 0x7f, to = (m >>> 7) & 0x7f;
            const victim = cap ? MVV_VAL[cap & 7] : 0;
            const attPt = board[from] & 7;
            const att = MVV_VAL[attPt];
            // Demote obvious losing captures (e.g. QxP defended by pawn) below killers
            const pawnAttSq = us === WHITE ? to + 16 : to - 16;
            const oppPawn = them | PAWN;
            const pawnDef = (((pawnAttSq - 1) & 0x88) === 0 && board[pawnAttSq - 1] === oppPawn) ||
                            (((pawnAttSq + 1) & 0x88) === 0 && board[pawnAttSq + 1] === oppPawn);
            const badCap = !promo && pawnDef && att > MVV_VAL[PAWN] && victim < att;
            const tierBase = badCap ? 1500000 : 5000000;
            scoreBuf[base + count] = tierBase + victim * 16 - att + (promo ? MVV_VAL[promo] * 4 : 0);
          } else if (m === killer1[ply]) scoreBuf[base + count] = 4000000;
          else if (m === killer2[ply]) scoreBuf[base + count] = 3500000;
          else {
            const from = m & 0x7f, to = (m >>> 7) & 0x7f;
            scoreBuf[base + count] = historyHeuristic[(board[from] * 128 + from) * 128 + to];
          }
        }
        count++;
      }

      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f, p = board[sq];
          if (!p || (p & 8) !== us) continue;
          const pt = p & 7;
          if (pt === PAWN) {
            const one = sq + pushDir;
            if ((one & 0x88) === 0 && board[one] === EMPTY) {
              if (r === promoRank) {
                push(sq | (one << 7) | (QUEEN << 18));
                if (!capturesOnly) {
                  push(sq | (one << 7) | (ROOK << 18));
                  push(sq | (one << 7) | (BISHOP << 18));
                  push(sq | (one << 7) | (KNIGHT << 18));
                }
              } else if (!capturesOnly) {
                push(sq | (one << 7));
                if (r === startRank) {
                  const two = one + pushDir;
                  if (board[two] === EMPTY) push(sq | (two << 7) | (FLAG_PAWN2 << 22));
                }
              }
            }
            for (let df = -1; df <= 1; df += 2) {
              const capSq = sq + pushDir + df;
              if ((capSq & 0x88) !== 0) continue;
              const t = board[capSq];
              if (t && (t & 8) === them) {
                if (r === promoRank) {
                  push(sq | (capSq << 7) | (t << 14) | (QUEEN << 18));
                  push(sq | (capSq << 7) | (t << 14) | (ROOK << 18));
                  push(sq | (capSq << 7) | (t << 14) | (BISHOP << 18));
                  push(sq | (capSq << 7) | (t << 14) | (KNIGHT << 18));
                } else push(sq | (capSq << 7) | (t << 14));
              } else if (capSq === ep) {
                push(sq | (capSq << 7) | ((them | PAWN) << 14) | (FLAG_EP << 22));
              }
            }
          } else if (pt === KNIGHT) {
            for (let i = 0; i < 8; i++) {
              const to = sq + KNIGHT_DIRS[i];
              if ((to & 0x88) !== 0) continue;
              const t = board[to];
              if (!t) { if (!capturesOnly) push(sq | (to << 7)); }
              else if ((t & 8) === them) push(sq | (to << 7) | (t << 14));
            }
          } else if (pt === BISHOP || pt === ROOK || pt === QUEEN) {
            const dirs = pt === BISHOP ? BISHOP_DIRS : (pt === ROOK ? ROOK_DIRS : QUEEN_DIRS);
            for (let i = 0; i < dirs.length; i++) {
              const d = dirs[i]; let to = sq + d;
              while ((to & 0x88) === 0) {
                const t = board[to];
                if (!t) { if (!capturesOnly) push(sq | (to << 7)); }
                else { if ((t & 8) === them) push(sq | (to << 7) | (t << 14)); break; }
                to += d;
              }
            }
          } else if (pt === KING) {
            for (let i = 0; i < 8; i++) {
              const to = sq + QUEEN_DIRS[i];
              if ((to & 0x88) !== 0) continue;
              const t = board[to];
              if (!t) { if (!capturesOnly) push(sq | (to << 7)); }
              else if ((t & 8) === them) push(sq | (to << 7) | (t << 14));
            }
            if (!capturesOnly) {
              if (us === WHITE && sq === 0x04) {
                if ((castling & CASTLE_WK) && !board[0x05] && !board[0x06] && board[0x07] === WR &&
                    !isSquareAttacked(0x04, BLACK) && !isSquareAttacked(0x05, BLACK) && !isSquareAttacked(0x06, BLACK))
                  push(0x04 | (0x06 << 7) | (FLAG_CASTLE << 22));
                if ((castling & CASTLE_WQ) && !board[0x03] && !board[0x02] && !board[0x01] && board[0x00] === WR &&
                    !isSquareAttacked(0x04, BLACK) && !isSquareAttacked(0x03, BLACK) && !isSquareAttacked(0x02, BLACK))
                  push(0x04 | (0x02 << 7) | (FLAG_CASTLE << 22));
              } else if (us === BLACK && sq === 0x74) {
                if ((castling & CASTLE_BK) && !board[0x75] && !board[0x76] && board[0x77] === BR &&
                    !isSquareAttacked(0x74, WHITE) && !isSquareAttacked(0x75, WHITE) && !isSquareAttacked(0x76, WHITE))
                  push(0x74 | (0x76 << 7) | (FLAG_CASTLE << 22));
                if ((castling & CASTLE_BQ) && !board[0x73] && !board[0x72] && !board[0x71] && board[0x70] === BR &&
                    !isSquareAttacked(0x74, WHITE) && !isSquareAttacked(0x73, WHITE) && !isSquareAttacked(0x72, WHITE))
                  push(0x74 | (0x72 << 7) | (FLAG_CASTLE << 22));
              }
            }
          }
        }
      }
      return count;
    }

    function pickMove(base, idx, count) {
      let bestIdx = idx, bestScore = scoreBuf[base + idx];
      for (let j = idx + 1; j < count; j++) {
        const sc = scoreBuf[base + j];
        if (sc > bestScore) { bestScore = sc; bestIdx = j; }
      }
      if (bestIdx !== idx) {
        const tm = moveBuf[base + idx]; moveBuf[base + idx] = moveBuf[base + bestIdx]; moveBuf[base + bestIdx] = tm;
        const ts = scoreBuf[base + idx]; scoreBuf[base + idx] = scoreBuf[base + bestIdx]; scoreBuf[base + bestIdx] = ts;
      }
      return moveBuf[base + idx];
    }

    const wPawnCount = new Int8Array(8);
    const bPawnCount = new Int8Array(8);
    const wPawnMaxRank = new Int8Array(8);
    const bPawnMinRank = new Int8Array(8);

    function evaluate() {
      let mgW = 0, egW = 0, mgB = 0, egB = 0, phase = 0;
      let wBishops = 0, bBishops = 0;
      let wKingAtt = 0, bKingAtt = 0;
      const wk = kingSq[WHITE], bk = kingSq[BLACK];
      const wkR = wk >> 4, wkF = wk & 7, bkR = bk >> 4, bkF = bk & 7;

      wPawnCount.fill(0); bPawnCount.fill(0);
      wPawnMaxRank.fill(-1); bPawnMinRank.fill(8);

      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = board[sq];
          if (!p) continue;
          const pt = p & 7;
          const isBlack = (p & 8) !== 0;
          phase += PHASE_WEIGHT[pt];

          if (isBlack) {
            mgB += PSQT_MG[p * 128 + sq];
            egB += PSQT_EG[p * 128 + sq];
            if (pt === PAWN) {
              bPawnCount[f]++;
              if (r < bPawnMinRank[f]) bPawnMinRank[f] = r;
            } else if (pt === KNIGHT) {
              let mob = 0;
              for (let i = 0; i < 8; i++) {
                const to = sq + KNIGHT_DIRS[i];
                if ((to & 0x88) === 0 && (board[to] === EMPTY || (board[to] & 8) === WHITE)) {
                  mob++;
                  if (wk >= 0 && Math.abs((to >> 4) - wkR) <= 1 && Math.abs((to & 7) - wkF) <= 1) bKingAtt += 10;
                }
              }
              mgB += (mob - 4) * 4; egB += (mob - 4) * 4;
            } else if (pt === BISHOP) {
              bBishops++;
              let mob = 0;
              for (let i = 0; i < 4; i++) {
                const d = BISHOP_DIRS[i]; let to = sq + d;
                while ((to & 0x88) === 0) {
                  mob++;
                  if (wk >= 0 && Math.abs((to >> 4) - wkR) <= 1 && Math.abs((to & 7) - wkF) <= 1) bKingAtt += 9;
                  if (board[to]) break;
                  to += d;
                }
              }
              mgB += (mob - 6) * 4; egB += (mob - 6) * 4;
            } else if (pt === ROOK) {
              let mob = 0;
              for (let i = 0; i < 4; i++) {
                const d = ROOK_DIRS[i]; let to = sq + d;
                while ((to & 0x88) === 0) {
                  mob++;
                  if (wk >= 0 && Math.abs((to >> 4) - wkR) <= 1 && Math.abs((to & 7) - wkF) <= 1) bKingAtt += 14;
                  if (board[to]) break;
                  to += d;
                }
              }
              mgB += (mob - 7) * 2; egB += (mob - 7) * 3;
            } else if (pt === QUEEN) {
              let mob = 0;
              for (let i = 0; i < 8; i++) {
                const d = QUEEN_DIRS[i]; let to = sq + d;
                while ((to & 0x88) === 0) {
                  mob++;
                  if (wk >= 0 && Math.abs((to >> 4) - wkR) <= 1 && Math.abs((to & 7) - wkF) <= 1) bKingAtt += 22;
                  if (board[to]) break;
                  to += d;
                }
              }
              mgB += (mob - 13); egB += (mob - 13) * 2;
            }
          } else {
            mgW += PSQT_MG[p * 128 + sq];
            egW += PSQT_EG[p * 128 + sq];
            if (pt === PAWN) {
              wPawnCount[f]++;
              if (r > wPawnMaxRank[f]) wPawnMaxRank[f] = r;
            } else if (pt === KNIGHT) {
              let mob = 0;
              for (let i = 0; i < 8; i++) {
                const to = sq + KNIGHT_DIRS[i];
                if ((to & 0x88) === 0 && (board[to] === EMPTY || (board[to] & 8) === BLACK)) {
                  mob++;
                  if (bk >= 0 && Math.abs((to >> 4) - bkR) <= 1 && Math.abs((to & 7) - bkF) <= 1) wKingAtt += 10;
                }
              }
              mgW += (mob - 4) * 4; egW += (mob - 4) * 4;
            } else if (pt === BISHOP) {
              wBishops++;
              let mob = 0;
              for (let i = 0; i < 4; i++) {
                const d = BISHOP_DIRS[i]; let to = sq + d;
                while ((to & 0x88) === 0) {
                  mob++;
                  if (bk >= 0 && Math.abs((to >> 4) - bkR) <= 1 && Math.abs((to & 7) - bkF) <= 1) wKingAtt += 9;
                  if (board[to]) break;
                  to += d;
                }
              }
              mgW += (mob - 6) * 4; egW += (mob - 6) * 4;
            } else if (pt === ROOK) {
              let mob = 0;
              for (let i = 0; i < 4; i++) {
                const d = ROOK_DIRS[i]; let to = sq + d;
                while ((to & 0x88) === 0) {
                  mob++;
                  if (bk >= 0 && Math.abs((to >> 4) - bkR) <= 1 && Math.abs((to & 7) - bkF) <= 1) wKingAtt += 14;
                  if (board[to]) break;
                  to += d;
                }
              }
              mgW += (mob - 7) * 2; egW += (mob - 7) * 3;
            } else if (pt === QUEEN) {
              let mob = 0;
              for (let i = 0; i < 8; i++) {
                const d = QUEEN_DIRS[i]; let to = sq + d;
                while ((to & 0x88) === 0) {
                  mob++;
                  if (bk >= 0 && Math.abs((to >> 4) - bkR) <= 1 && Math.abs((to & 7) - bkF) <= 1) wKingAtt += 22;
                  if (board[to]) break;
                  to += d;
                }
              }
              mgW += (mob - 13); egW += (mob - 13) * 2;
            }
          }
        }
      }

      if (wBishops >= 2) { mgW += 30; egW += 48; }
      if (bBishops >= 2) { mgB += 30; egB += 48; }

      // King danger penalty (quadratic in attack zone units)
      if (wKingAtt > 15) mgW += Math.min(280, (wKingAtt * wKingAtt) >> 4);
      if (bKingAtt > 15) mgB += Math.min(280, (bKingAtt * bKingAtt) >> 4);

      const passedBonus = [0, 8, 14, 24, 42, 70, 110, 0];
      for (let f = 0; f < 8; f++) {
        const wc = wPawnCount[f], bc = bPawnCount[f];
        if (wc > 1) { mgW -= 12 * (wc - 1); egW -= 18 * (wc - 1); }
        if (bc > 1) { mgB -= 12 * (bc - 1); egB -= 18 * (bc - 1); }

        if (wc > 0 && (f === 0 || wPawnCount[f - 1] === 0) && (f === 7 || wPawnCount[f + 1] === 0)) { mgW -= 14; egW -= 18; }
        if (bc > 0 && (f === 0 || bPawnCount[f - 1] === 0) && (f === 7 || bPawnCount[f + 1] === 0)) { mgB -= 14; egB -= 18; }

        if (wc > 0) {
          const wr = wPawnMaxRank[f];
          const bBlk = (bPawnMinRank[f] > wr && bPawnMinRank[f] < 8) ||
                       (f > 0 && bPawnMinRank[f - 1] > wr && bPawnMinRank[f - 1] < 8) ||
                       (f < 7 && bPawnMinRank[f + 1] > wr && bPawnMinRank[f + 1] < 8);
          if (!bBlk) { mgW += passedBonus[wr] >> 1; egW += passedBonus[wr]; }
        }
        if (bc > 0) {
          const br = bPawnMinRank[f];
          const wBlk = (wPawnMaxRank[f] < br && wPawnMaxRank[f] >= 0) ||
                       (f > 0 && wPawnMaxRank[f - 1] < br && wPawnMaxRank[f - 1] >= 0) ||
                       (f < 7 && wPawnMaxRank[f + 1] < br && wPawnMaxRank[f + 1] >= 0);
          if (!wBlk) { mgB += passedBonus[7 - br] >> 1; egB += passedBonus[7 - br]; }
        }
      }

      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const p = board[(r << 4) | f];
          if ((p & 7) === ROOK) {
            if ((p & 8) === WHITE) {
              if (wPawnCount[f] === 0) { mgW += bPawnCount[f] === 0 ? 24 : 12; egW += bPawnCount[f] === 0 ? 18 : 8; }
              if (r === 6) { mgW += 18; egW += 26; }
            } else {
              if (bPawnCount[f] === 0) { mgB += wPawnCount[f] === 0 ? 24 : 12; egB += wPawnCount[f] === 0 ? 18 : 8; }
              if (r === 1) { mgB += 18; egB += 26; }
            }
          }
        }
      }

      if (wk >= 0 && wkR <= 1) {
        for (let df = -1; df <= 1; df++) {
          const ff = wkF + df;
          if (ff >= 0 && ff < 8) {
            if (board[0x10 | ff] === WP) mgW += 15;
            else if (board[0x20 | ff] === WP) mgW += 7;
            else mgW -= 11;
          }
        }
      }
      if (bk >= 0 && bkR >= 6) {
        for (let df = -1; df <= 1; df++) {
          const ff = bkF + df;
          if (ff >= 0 && ff < 8) {
            if (board[0x60 | ff] === BP) mgB += 15;
            else if (board[0x50 | ff] === BP) mgB += 7;
            else mgB -= 11;
          }
        }
      }

      const mgScore = mgW - mgB, egScore = egW - egB;
      const clampedPhase = phase > 24 ? 24 : phase;
      const score = ((mgScore * clampedPhase) + (egScore * (24 - clampedPhase))) / 24 | 0;
      return (turn === WHITE ? score : -score) + 10;
    }

    function hasNonPawnMaterial(side) {
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const p = board[(r << 4) | f];
          if (p && (p & 8) === side) {
            const pt = p & 7;
            if (pt >= KNIGHT && pt <= QUEEN) return true;
          }
        }
      }
      return false;
    }

    function isRepetition() {
      for (let i = pathLen - 3; i >= 0; i -= 2) {
        if (pathHi[i] === hashHi && pathLo[i] === hashLo) return true;
      }
      return false;
    }

    function quiescence(alpha, beta, ply) {
      nodes++;
      if ((nodes & 2047) === 0 && Date.now() >= searchDeadline) { stopSearch = true; return alpha; }
      if (ply >= MAX_PLY - 1) return evaluate();

      const inChk = inCheck(turn);
      let standPat = -INF;
      if (!inChk) {
        standPat = evaluate();
        if (standPat >= beta) return beta;
        if (standPat > alpha) alpha = standPat;
      }

      // If in check, generate ALL evasions so we never miss mate or forced capture!
      const count = generateMoves(ply, !inChk, 0);
      const base = ply * 256;
      let legalCount = 0;
      for (let i = 0; i < count; i++) {
        const m = pickMove(base, i, count);
        const cap = (m >>> 14) & 0xf, promo = (m >>> 18) & 0xf;
        if (!inChk && !promo && cap && standPat + MVV_VAL[cap & 7] + 190 < alpha) continue;

        if (!makeMove(m, ply)) continue;
        legalCount++;
        const score = -quiescence(-beta, -alpha, ply + 1);
        unmakeLegal(ply);
        if (stopSearch) return alpha;

        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      if (inChk && legalCount === 0) return -(MATE_SCORE - ply);
      return alpha;
    }

    function alphaBeta(depth, alpha, beta, ply, allowNull, excludedMove) {
      pvLength[ply] = ply;
      if (ply > 0 && (halfmove >= 100 || isRepetition())) return 0;
      if (ply >= MAX_PLY - 1) return evaluate();

      const inChk = inCheck(turn);
      if (inChk && ply < 22 && depth < 12) depth++;
      if (depth <= 0) return quiescence(alpha, beta, ply);

      nodes++;
      if ((nodes & 2047) === 0 && Date.now() >= searchDeadline) { stopSearch = true; return alpha; }

      const isPv = (beta - alpha) > 1;
      const ttIdx = (hashHi ^ hashLo) & TT_MASK;
      let ttBest = 0;
      if (!excludedMove && ttKeyHi[ttIdx] === hashHi && ttKeyLo[ttIdx] === hashLo) {
        ttBest = ttMove[ttIdx];
        if (!isPv && ttDepth[ttIdx] >= depth) {
          let s = ttScore[ttIdx];
          if (s > MATE_BOUND) s -= ply;
          else if (s < -MATE_BOUND) s += ply;
          const flag = ttFlag[ttIdx];
          if (flag === TT_EXACT || (flag === TT_LOWER && s >= beta) || (flag === TT_UPPER && s <= alpha)) return s;
        }
      }

      if (allowNull && !isPv && !inChk && depth >= 3 && hasNonPawnMaterial(turn)) {
        makeNullMove(ply);
        const R = depth >= 6 ? 3 : 2;
        const nullScore = -alphaBeta(depth - 1 - R, -beta, -beta + 1, ply + 1, false, 0);
        unmakeNullMove(ply);
        if (stopSearch) return alpha;
        if (nullScore >= beta) return beta;
      }

      const count = generateMoves(ply, false, ttBest);
      const base = ply * 256;
      const origAlpha = alpha;
      let legalMoves = 0, bestMove = 0, bestScore = -INF;

      for (let i = 0; i < count; i++) {
        const m = pickMove(base, i, count);
        if (m === excludedMove || !makeMove(m, ply)) continue;
        legalMoves++;
        const isCapture = ((m >>> 14) & 0xf) !== 0, isPromo = ((m >>> 18) & 0xf) !== 0;
        let score;

        if (legalMoves === 1) {
          score = -alphaBeta(depth - 1, -beta, -alpha, ply + 1, true, 0);
        } else {
          let reduction = 0;
          if (depth >= 3 && legalMoves >= 4 && !isCapture && !isPromo && !inChk && m !== killer1[ply] && m !== killer2[ply]) {
            reduction = (depth >= 6 && legalMoves >= 8) ? 2 : 1;
          }
          score = -alphaBeta(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true, 0);
          if (reduction > 0 && score > alpha) score = -alphaBeta(depth - 1, -alpha - 1, -alpha, ply + 1, true, 0);
          if (score > alpha && score < beta) score = -alphaBeta(depth - 1, -beta, -alpha, ply + 1, true, 0);
        }
        unmakeLegal(ply);
        if (stopSearch) return alpha;

        if (score > bestScore) {
          bestScore = score; bestMove = m;
          if (score > alpha) {
            alpha = score;
            pvTable[ply * MAX_PLY + ply] = m;
            const childLen = pvLength[ply + 1];
            for (let k = ply + 1; k < childLen; k++) pvTable[ply * MAX_PLY + k] = pvTable[(ply + 1) * MAX_PLY + k];
            pvLength[ply] = childLen;

            if (score >= beta) {
              if (!isCapture && !isPromo) {
                if (killer1[ply] !== m) { killer2[ply] = killer1[ply]; killer1[ply] = m; }
                const from = m & 0x7f, to = (m >>> 7) & 0x7f;
                const movedPiece = uPiece[ply];
                const hIdx = (movedPiece * 128 + from) * 128 + to;
                historyHeuristic[hIdx] = Math.min(2000000, historyHeuristic[hIdx] + depth * depth);
              }
              break;
            }
          }
        }
      }

      if (legalMoves === 0) return excludedMove ? -INF : (inChk ? -(MATE_SCORE - ply) : 0);

      if (!excludedMove && !stopSearch) {
        let storeScore = bestScore;
        if (storeScore > MATE_BOUND) storeScore += ply;
        else if (storeScore < -MATE_BOUND) storeScore -= ply;
        ttKeyHi[ttIdx] = hashHi; ttKeyLo[ttIdx] = hashLo; ttDepth[ttIdx] = depth;
        ttScore[ttIdx] = storeScore; ttMove[ttIdx] = bestMove;
        ttFlag[ttIdx] = bestScore <= origAlpha ? TT_UPPER : (bestScore >= beta ? TT_LOWER : TT_EXACT);
      }
      return bestScore;
    }

    function countLegalMovesAtRoot() {
      const c = generateMoves(0, false, 0);
      let legal = 0;
      for (let i = 0; i < c; i++) if (makeMove(moveBuf[i], 0)) { legal++; unmakeLegal(0); }
      return legal;
    }

    function normalizeResult(scoreFromMover, pvArr) {
      const whiteMult = turn === WHITE ? 1 : -1;
      let mateIn = 0, cp = scoreFromMover * whiteMult;
      if (Math.abs(scoreFromMover) > MATE_BOUND) {
        const pliesToMate = MATE_SCORE - Math.abs(scoreFromMover);
        const fullMoves = Math.max(1, Math.ceil(pliesToMate / 2));
        mateIn = (scoreFromMover > 0 ? fullMoves : -fullMoves) * whiteMult;
        cp = (scoreFromMover > 0 ? 1 : -1) * whiteMult * (30000 - pliesToMate);
      }
      return { cp, mateIn, pv: pvArr };
    }

    function searchRootExcluding(depth, excludedArr) {
      pvLength[0] = 0;
      const count = generateMoves(0, false, 0);
      let alpha = -INF, beta = INF, bestScore = -INF, legalMoves = 0;
      for (let i = 0; i < count; i++) {
        const m = pickMove(0, i, count);
        if (excludedArr.indexOf(m) !== -1 || !makeMove(m, 0)) continue;
        legalMoves++;
        let score = legalMoves === 1
          ? -alphaBeta(depth - 1, -beta, -alpha, 1, true, 0)
          : -alphaBeta(depth - 1, -alpha - 1, -alpha, 1, true, 0);
        if (legalMoves > 1 && score > alpha && score < beta) {
          score = -alphaBeta(depth - 1, -beta, -alpha, 1, true, 0);
        }
        unmakeLegal(0);
        if (stopSearch) return alpha;
        if (score > bestScore) {
          bestScore = score;
          if (score > alpha) {
            alpha = score;
            pvTable[0] = m;
            const childLen = pvLength[1];
            for (let k = 1; k < childLen; k++) pvTable[k] = pvTable[MAX_PLY + k];
            pvLength[0] = childLen;
          }
        }
      }
      return legalMoves > 0 ? bestScore : -INF;
    }

    function searchPosition(fen, maxDepth, timeLimitMs, multiPV, jobId, onProgress) {
      loadFen(fen);
      pathHi[0] = hashHi; pathLo[0] = hashLo; pathLen = 1;
      killer1.fill(0); killer2.fill(0);
      for (let i = 0; i < historyHeuristic.length; i++) historyHeuristic[i] >>= 2;

      const rootLegalCount = countLegalMovesAtRoot();
      if (rootLegalCount === 0) {
        const chk = inCheck(turn);
        const whiteMult = turn === WHITE ? 1 : -1;
        return {
          legalCount: 0, depth: 0, nodes: 0,
          isCheckmate: chk, isStalemate: !chk,
          winner: chk ? (turn === WHITE ? 'b' : 'w') : 'draw',
          lines: [{ cp: chk ? -30000 * whiteMult : 0, mateIn: 0, isMateNow: chk, bestMove: null, pv: [] }]
        };
      }

      const numPV = Math.min(multiPV || 1, rootLegalCount);
      nodes = 0; stopSearch = false;
      searchDeadline = Date.now() + (timeLimitMs || 250);
      let completedLines = [], completedDepth = 0;

      for (let d = 1; d <= maxDepth; d++) {
        const depthLines = [];
        let excluded = 0, secondExcluded = 0;
        for (let pvIdx = 0; pvIdx < numPV; pvIdx++) {
          const score = pvIdx === 0
            ? alphaBeta(d, -INF, INF, 0, true, 0)
            : searchRootExcluding(d, pvIdx === 1 ? [excluded] : [excluded, secondExcluded]);
          if (stopSearch) break;
          const len = pvLength[0], pvUcis = [];
          for (let k = 0; k < len; k++) pvUcis.push(moveToUci(pvTable[k]));
          if (pvIdx === 0) excluded = pvTable[0];
          else if (pvIdx === 1) secondExcluded = pvTable[0];
          const norm = normalizeResult(score, pvUcis);
          depthLines.push({ bestMove: pvUcis[0] || null, cp: norm.cp, mateIn: norm.mateIn, pv: norm.pv });
        }
        if (stopSearch) break;
        completedDepth = d; completedLines = depthLines;
        if (onProgress && d >= 3) onProgress({ jobId, depth: completedDepth, nodes, legalCount: rootLegalCount, lines: completedLines });
        if (numPV === 1 && completedLines[0] && completedLines[0].mateIn !== 0 && d >= 4) break;
        if (rootLegalCount === 1 && d >= 2) break;
        if (Date.now() >= searchDeadline) break;
      }

      if (completedLines.length === 0) {
        stopSearch = false; searchDeadline = Date.now() + 2000;
        const score = alphaBeta(1, -INF, INF, 0, true, 0);
        const len = pvLength[0], pvUcis = [];
        for (let k = 0; k < len; k++) pvUcis.push(moveToUci(pvTable[k]));
        const norm = normalizeResult(score, pvUcis);
        completedDepth = 1;
        completedLines = [{ bestMove: pvUcis[0] || null, cp: norm.cp, mateIn: norm.mateIn, pv: norm.pv }];
      }

      return { legalCount: rootLegalCount, depth: completedDepth, nodes, lines: completedLines };
    }

    self.onmessage = function (e) {
      const msg = e.data;
      if (!msg) return;
      if (msg.type === 'analyzePosition') {
        activeJobId = msg.jobId;
        const res = searchPosition(msg.fen, msg.maxDepth || 10, msg.timeLimitMs || 1500, msg.multiPV || 3, msg.jobId, (prog) => {
          if (prog.jobId === activeJobId) self.postMessage({ type: 'positionProgress', ...prog });
        });
        self.postMessage({ type: 'positionDone', jobId: msg.jobId, ...res });
      } else if (msg.type === 'stop') {
        activeJobId++;
        stopSearch = true;
      }
    };
  }

  // ==================== STOCKFISH UCI WORKER WRAPPER ====================
  function buildStockfishWasmBlobUrl(cdnBase, scriptUrl) {
    const code = `
      const CDN_BASE = '${cdnBase}';
      function rewriteUrl(u) {
        if (typeof u !== 'string') return u;
        if (/^https?:\\/\\//i.test(u) || /^data:/i.test(u)) return u;
        const clean = u.split('#')[0].split('?')[0].replace(/^.*\\//, '');
        if (/\\.(wasm|nnue|js|bin)$/i.test(clean)) {
          return CDN_BASE + clean;
        }
        if (!/^[a-z]+:/i.test(u)) {
          return CDN_BASE + clean;
        }
        return u;
      }
      const origFetch = self.fetch ? self.fetch.bind(self) : null;
      if (origFetch) {
        self.fetch = function(input, init) {
          if (typeof input === 'string') {
            input = rewriteUrl(input);
          } else if (input && typeof input.url === 'string') {
            const rw = rewriteUrl(input.url);
            if (rw !== input.url) input = new Request(rw, input);
          }
          return origFetch(input, init);
        };
      }
      if (typeof XMLHttpRequest !== 'undefined') {
        const origOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function(method, url) {
          if (typeof url === 'string') arguments[1] = rewriteUrl(url);
          return origOpen.apply(this, arguments);
        };
      }
      self.Module = {
        locateFile: function(path) {
          return rewriteUrl(path);
        }
      };
      importScripts('${scriptUrl}');
    `;
    return URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
  }

  function buildStockfish19BlobUrl() {
    return buildStockfishWasmBlobUrl(STOCKFISH_19_BASE, STOCKFISH_19_JS);
  }

  function buildStockfish18BlobUrl() {
    return buildStockfishWasmBlobUrl(STOCKFISH_18_BASE, STOCKFISH_18_JS);
  }

  function buildStockfish10BlobUrl() {
    const code = `importScripts('${STOCKFISH_10_JS}');`;
    return URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
  }

  function checkTerminalPosition(fen) {
    if (!global.ChessCore) return null;
    const b = new global.ChessCore.ChessBoard(fen);
    const legal = b.getLegalMoves();
    if (legal.length > 0) return { legalCount: legal.length };
    const chk = b.isInCheck();
    const isWhite = b.turn === global.ChessCore.WHITE;
    const whiteMult = isWhite ? 1 : -1;
    return {
      legalCount: 0,
      depth: 0,
      nodes: 0,
      isCheckmate: chk,
      isStalemate: !chk,
      winner: chk ? (isWhite ? 'b' : 'w') : 'draw',
      lines: [{ cp: chk ? -30000 * whiteMult : 0, mateIn: 0, isMateNow: chk, bestMove: null, pv: [] }]
    };
  }

  /**
   * Manages a single Stockfish UCI worker with strict stop/bestmove serialization
   * so aborted searches never leak info lines into subsequent positions.
   */
  class StockfishSlot {
    constructor(blobUrl, label) {
      this.blobUrl = blobUrl;
      this.label = label;
      this.worker = null;
      this.ready = false;
      this.state = 'booting'; // booting | idle | searching | stopping
      this.currentTask = null;
      this.pendingTask = null;
      this.currentMultiPV = 1;
      this.watchdog = null;
    }

    init(timeoutMs) {
      return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            this.terminate();
            reject(new Error('Stockfish init timeout'));
          }
        }, timeoutMs || 4500);

        try {
          this.worker = new Worker(this.blobUrl);
        } catch (err) {
          clearTimeout(timer);
          reject(err);
          return;
        }

        this.worker.onerror = (e) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            this.terminate();
            reject(new Error(e.message || 'Worker error'));
          }
        };

        this.worker.onmessage = (e) => {
          const line = typeof e.data === 'string' ? e.data : String(e.data || '');
          if (!settled) {
            if (line === 'uciok' || line.startsWith('uciok')) {
              this.worker.postMessage('setoption name Hash value 32');
              this.worker.postMessage('isready');
            } else if (line === 'readyok' || line.startsWith('readyok')) {
              settled = true;
              clearTimeout(timer);
              this.ready = true;
              this.state = 'idle';
              resolve(this);
            }
            return;
          }
          this._handleUciLine(line);
        };

        this.worker.postMessage('uci');
      });
    }

    _handleUciLine(line) {
      if (line.startsWith('info ') && this.state === 'searching' && this.currentTask) {
        if (/\b(upperbound|lowerbound)\b/.test(line)) return;
        const depthM = line.match(/\bdepth\s+(\d+)/);
        const pvM = line.match(/\bpv\s+(.+)$/);
        const scoreM = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
        if (!depthM || !scoreM || !pvM) return;

        const depth = parseInt(depthM[1], 10);
        const mpvM = line.match(/\bmultipv\s+(\d+)/);
        const mpv = mpvM ? parseInt(mpvM[1], 10) : 1;
        const nodesM = line.match(/\bnodes\s+(\d+)/);
        const nodes = nodesM ? parseInt(nodesM[1], 10) : this.currentTask.nodes;
        const pvArr = pvM[1].trim().split(/\s+/);

        const rawType = scoreM[1];
        const rawVal = parseInt(scoreM[2], 10);
        const mult = this.currentTask.isWhiteTurn ? 1 : -1;

        let cp = 0, mateIn = 0;
        if (rawType === 'cp') {
          cp = rawVal * mult;
        } else {
          mateIn = rawVal * mult;
          cp = (rawVal > 0 ? 1 : -1) * mult * (30000 - Math.abs(rawVal));
        }

        const task = this.currentTask;
        task.nodes = Math.max(task.nodes, nodes);
        task.depth = Math.max(task.depth, depth);
        task.pvMap.set(mpv, { bestMove: pvArr[0] || null, cp, mateIn, pv: pvArr, depth });

        if (task.onProgress && depth >= 4 && mpv === 1) {
          task.onProgress(this._buildResult(task));
        }
      } else if (line.startsWith('bestmove')) {
        clearTimeout(this.watchdog);
        this.watchdog = null;
        const finished = this.currentTask;
        this.currentTask = null;
        const wasStopping = (this.state === 'stopping');
        this.state = 'idle';

        if (!wasStopping && finished) {
          const bmM = line.match(/^bestmove\s+([a-h][1-8][a-h][1-8][nbrq]?)/);
          if (bmM && finished.pvMap.size === 0) {
            finished.pvMap.set(1, { bestMove: bmM[1], cp: 0, mateIn: 0, pv: [bmM[1]], depth: 1 });
          }
          if (finished.onDone) finished.onDone(this._buildResult(finished));
        }
        if (this.pendingTask) {
          const next = this.pendingTask;
          this.pendingTask = null;
          this._startTask(next);
        }
      }
    }

    _buildResult(task) {
      const entries = Array.from(task.pvMap.entries()).sort((a, b) => a[0] - b[0]);
      const lines = entries.map((e) => ({
        bestMove: e[1].bestMove,
        cp: e[1].cp,
        mateIn: e[1].mateIn,
        pv: e[1].pv
      }));
      return {
        jobId: task.jobId,
        legalCount: task.legalCount,
        depth: task.depth,
        nodes: task.nodes,
        lines
      };
    }

    search(task) {
      const term = checkTerminalPosition(task.fen);
      if (term && term.legalCount === 0) {
        if (task.onDone) task.onDone({ jobId: task.jobId, ...term });
        return;
      }
      task.legalCount = term ? term.legalCount : 20;
      task.isWhiteTurn = task.fen.trim().split(/\s+/)[1] === 'w';
      task.pvMap = new Map();
      task.depth = 0;
      task.nodes = 0;

      if (this.state === 'searching' || this.state === 'stopping') {
        this.pendingTask = task;
        if (this.state === 'searching') {
          this.state = 'stopping';
          this.worker.postMessage('stop');
        }
      } else {
        this._startTask(task);
      }
    }

    _startTask(task) {
      clearTimeout(this.watchdog);
      this.currentTask = task;
      this.state = 'searching';
      const targetMpv = Math.min(task.multiPV || 1, task.legalCount || 1);
      if (targetMpv !== this.currentMultiPV) {
        this.currentMultiPV = targetMpv;
        this.worker.postMessage('setoption name MultiPV value ' + targetMpv);
      }
      this.worker.postMessage('position fen ' + task.fen);
      const goParts = ['go'];
      if (task.maxDepth) goParts.push('depth', String(task.maxDepth));
      if (task.timeLimitMs) goParts.push('movetime', String(task.timeLimitMs));
      this.worker.postMessage(goParts.join(' '));

      // Watchdog ensures a stalled worker never hangs batch queues
      const limit = Math.max(4000, (task.timeLimitMs || 1500) + 3500);
      this.watchdog = setTimeout(() => {
        if (this.currentTask === task && this.state === 'searching' && this.worker) {
          this.worker.postMessage('stop');
          this.watchdog = setTimeout(() => {
            if (this.currentTask === task && this.state === 'searching') {
              const stalled = this.currentTask;
              this.currentTask = null;
              this.state = 'idle';
              if (stalled.onDone) stalled.onDone(this._buildResult(stalled));
            }
          }, 900);
        }
      }, limit);
    }

    stop() {
      clearTimeout(this.watchdog);
      this.pendingTask = null;
      if (this.state === 'searching') {
        this.state = 'stopping';
        this.worker.postMessage('stop');
      }
    }

    terminate() {
      clearTimeout(this.watchdog);
      this.watchdog = null;
      this.pendingTask = null;
      this.currentTask = null;
      if (this.worker) {
        try { this.worker.terminate(); } catch (e) {}
        this.worker = null;
      }
      this.ready = false;
      this.state = 'idle';
    }
  }

  /**
   * Local built-in 0x88 worker slot wrapper matching the same interface.
   */
  class LocalWorkerSlot {
    constructor(blobUrl) {
      this.blobUrl = blobUrl;
      this.label = 'Motor Local Pro';
      this.worker = null;
      this.handlers = new Map();
      this._spawn();
    }
    _spawn() {
      this.worker = new Worker(this.blobUrl);
      this.worker.onmessage = (e) => {
        const data = e.data;
        if (!data || data.jobId === undefined) return;
        const cb = this.handlers.get(data.jobId);
        if (!cb) return;
        if (data.type === 'positionProgress' && cb.onProgress) cb.onProgress(data);
        else if (data.type === 'positionDone') {
          this.handlers.delete(data.jobId);
          if (cb.onDone) cb.onDone(data);
        }
      };
    }
    search(task) {
      this.handlers.set(task.jobId, { onProgress: task.onProgress, onDone: task.onDone });
      this.worker.postMessage({
        type: 'analyzePosition',
        jobId: task.jobId,
        fen: task.fen,
        maxDepth: task.maxDepth,
        timeLimitMs: task.timeLimitMs,
        multiPV: task.multiPV
      });
    }
    stop() {
      this.handlers.clear();
      if (this.worker) this.worker.postMessage({ type: 'stop' });
    }
    terminate(noRespawn) {
      this.handlers.clear();
      if (this.worker) {
        try { this.worker.terminate(); } catch (e) {}
        this.worker = null;
      }
      if (!noRespawn) this._spawn();
    }
  }

  // ==================== HYBRID ENGINE CLIENT ====================
  class EngineClient {
    constructor(options) {
      this.onEngineChange = (options && options.onEngineChange) || (() => {});
      this.jobCounter = 0;
      this.activeBatchId = 0;

      const localSrc = `(${localEngineWorkerMain.toString()})();`;
      this.localBlobUrl = URL.createObjectURL(new Blob([localSrc], { type: 'application/javascript' }));

      this.mode = 'local'; // 'sf19' | 'sf10' | 'local'
      this.engineName = 'Motor Local Pro';
      this.poolSize = Math.min(3, Math.max(2, (navigator.hardwareConcurrency || 2) - 1));

      this.liveSlot = new LocalWorkerSlot(this.localBlobUrl);
      this.batchPool = [];
      this.sfBlobUrl = null;
      this.bootPromise = this._bootStockfish();
    }

    async _bootStockfish() {
      // Try Stockfish 19 WASM, then Stockfish 18 WASM, then Stockfish 10 Pure JS, else keep Local Engine
      const attempts = [
        { mode: 'sf19', name: 'Stockfish 19 NNUE', buildUrl: buildStockfish19BlobUrl, timeout: 7000 },
        { mode: 'sf18', name: 'Stockfish 18 NNUE', buildUrl: buildStockfish18BlobUrl, timeout: 6500 },
        { mode: 'sf10', name: 'Stockfish 10', buildUrl: buildStockfish10BlobUrl, timeout: 5500 }
      ];
      let lastErr = '';
      for (const att of attempts) {
        try {
          const url = att.buildUrl();
          const slot = new StockfishSlot(url, att.name);
          await slot.init(att.timeout);
          // Success! Upgrade liveSlot & remember blobUrl for batch pool
          this.liveSlot.terminate(true);
          this.liveSlot = slot;
          this.sfBlobUrl = url;
          this.mode = att.mode;
          this.engineName = att.name;
          this.onEngineChange({ mode: this.mode, name: this.engineName, threads: this.poolSize });
          return true;
        } catch (e) {
          lastErr = (e && e.message) ? e.message : 'Network/Worker error';
        }
      }
      this.mode = 'local';
      this.engineName = 'Motor Local Pro';
      this.onEngineChange({ mode: this.mode, name: this.engineName, threads: this.poolSize, reason: lastErr });
      return false;
    }

    async _ensureBatchPool() {
      await this.bootPromise;
      if (this.batchPool.length >= this.poolSize) return this.batchPool;

      if (this.mode !== 'local' && this.sfBlobUrl) {
        // Reuse liveSlot as worker 0 and spawn parallel Stockfish workers (browser caches script/wasm)
        const pool = [this.liveSlot];
        const extraPromises = [];
        for (let i = 1; i < this.poolSize; i++) {
          const s = new StockfishSlot(this.sfBlobUrl, this.engineName);
          extraPromises.push(s.init(4000).then(() => s).catch(() => null));
        }
        const extras = await Promise.all(extraPromises);
        for (const ex of extras) {
          if (ex) pool.push(ex);
        }
        this.batchPool = pool;
      } else {
        const pool = [this.liveSlot];
        for (let i = 1; i < this.poolSize; i++) {
          pool.push(new LocalWorkerSlot(this.localBlobUrl));
        }
        this.batchPool = pool;
      }
      return this.batchPool;
    }

    stop() {
      this.activeBatchId++;
      if (this.liveSlot) this.liveSlot.stop();
      for (const w of this.batchPool) w.stop();
    }

    restart() {
      this.stop();
    }

    async analyzePosition({ fen, maxDepth, timeLimitMs, multiPV = 3, onProgress, onDone }) {
      const jobId = ++this.jobCounter;
      await this.bootPromise;
      const isSf = this.mode !== 'local';
      const depth = maxDepth || (isSf ? 15 : 10);
      const timeMs = timeLimitMs || (isSf ? 1800 : 1200);

      this.liveSlot.search({
        jobId,
        fen,
        maxDepth: depth,
        timeLimitMs: timeMs,
        multiPV,
        onProgress,
        onDone
      });
      return jobId;
    }

    async analyzeBatch({ positions, tier = 'standard', onProgress, onDone }) {
      const batchId = ++this.activeBatchId;
      const pool = await this._ensureBatchPool();
      if (batchId !== this.activeBatchId) return batchId;

      const isSf = this.mode !== 'local';
      // Depth & movetime tuned per engine capability
      const cfg = isSf
        ? (tier === 'fast' ? { depth: 11, ms: 320 } : (tier === 'deep' ? { depth: 16, ms: 1200 } : { depth: 13, ms: 600 }))
        : (tier === 'fast' ? { depth: 6, ms: 100 } : (tier === 'deep' ? { depth: 9, ms: 380 } : { depth: 7, ms: 180 }));

      const queue = positions.slice();
      const results = new Array(positions.length);
      let completed = 0;

      const runWorker = (slot) => new Promise((resolve) => {
        const next = () => {
          if (batchId !== this.activeBatchId || queue.length === 0) {
            resolve();
            return;
          }
          const pos = queue.shift();
          const jobId = ++this.jobCounter;
          slot.search({
            jobId,
            fen: pos.fen,
            maxDepth: cfg.depth,
            timeLimitMs: cfg.ms,
            multiPV: 2,
            onProgress: null,
            onDone: (res) => {
              if (batchId !== this.activeBatchId) { resolve(); return; }
              const item = { idx: pos.idx, ...res };
              results[pos.idx] = item;
              completed++;
              if (onProgress) {
                onProgress({
                  jobId: batchId,
                  completed,
                  total: positions.length,
                  depthUsed: cfg.depth,
                  item
                });
              }
              next();
            }
          });
        };
        next();
      });

      await Promise.all(pool.map(runWorker));
      if (batchId === this.activeBatchId && onDone) {
        onDone({ jobId: batchId, depthUsed: cfg.depth, engineName: this.engineName, results });
      }
      return batchId;
    }
  }

  global.ChessEngine = { EngineClient };
})(window);
