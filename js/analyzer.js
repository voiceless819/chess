/**
 * analyzer.js
 * Win probability model, Chess.com-style move classifications, CAPS-like accuracy,
 * phase breakdown, tactical sacrifice detection, and bilingual Coach commentary.
 */
(function (global) {
  'use strict';

  const CLASSIFICATIONS = {
    brilliant: {
      key: 'brilliant',
      symbol: '!!',
      color: '#26C2A3',
      nag: '$3',
      labelEs: 'Brillante',
      labelEn: 'Brilliant'
    },
    great: {
      key: 'great',
      symbol: '!',
      color: '#749BBF',
      nag: '$1',
      labelEs: 'Genial',
      labelEn: 'Great'
    },
    best: {
      key: 'best',
      symbol: '★',
      color: '#81B64C',
      nag: '',
      labelEs: 'Mejor',
      labelEn: 'Best'
    },
    excellent: {
      key: 'excellent',
      symbol: '👍',
      color: '#81B64C',
      nag: '',
      labelEs: 'Excelente',
      labelEn: 'Excellent'
    },
    good: {
      key: 'good',
      symbol: '✓',
      color: '#95B776',
      nag: '',
      labelEs: 'Buena',
      labelEn: 'Good'
    },
    book: {
      key: 'book',
      symbol: '📖',
      color: '#D5A47D',
      nag: '',
      labelEs: 'Libro',
      labelEn: 'Book'
    },
    forced: {
      key: 'forced',
      symbol: '➜',
      color: '#81B64C',
      nag: '',
      labelEs: 'Única',
      labelEn: 'Forced'
    },
    inaccuracy: {
      key: 'inaccuracy',
      symbol: '?!',
      color: '#F7C631',
      nag: '$6',
      labelEs: 'Imprecisión',
      labelEn: 'Inaccuracy'
    },
    mistake: {
      key: 'mistake',
      symbol: '?',
      color: '#DD7C2C',
      nag: '$2',
      labelEs: 'Error',
      labelEn: 'Mistake'
    },
    miss: {
      key: 'miss',
      symbol: '✕',
      color: '#FF7769',
      nag: '',
      labelEs: 'Oportunidad',
      labelEn: 'Miss'
    },
    blunder: {
      key: 'blunder',
      symbol: '??',
      color: '#FA412D',
      nag: '$4',
      labelEs: 'Error grave',
      labelEn: 'Blunder'
    }
  };

  // Authentic Chess.com-style badge SVGs (using paths extracted from HTML for great/best/excellent)
  function getClassificationSvg(key, size) {
    const s = size || 18;
    const c = CLASSIFICATIONS[key] || CLASSIFICATIONS.good;
    let inner = '';
    if (key === 'great') {
      inner = `<path opacity="0.3" d="M9,.5a9,9,0,1,0,9,9A9,9,0,0,0,9,.5Z"/><path fill="#749BBF" d="M9,0a9,9,0,1,0,9,9A9,9,0,0,0,9,0Z"/><path opacity="0.2" d="M10.32,14.6a.27.27,0,0,1,0,.13.44.44,0,0,1-.08.11l-.11.08-.13,0H8l-.13,0-.11-.08a.41.41,0,0,1-.08-.24V12.7a.27.27,0,0,1,0-.13.36.36,0,0,1,.07-.1.39.39,0,0,1,.1-.08l.13,0h2a.31.31,0,0,1,.24.1.39.39,0,0,1,.08.1.51.51,0,0,1,0,.13Zm-.12-3.93a.17.17,0,0,1,0,.12.41.41,0,0,1-.07.11.4.4,0,0,1-.23.08H8.1a.31.31,0,0,1-.34-.31L7.61,3.9a.36.36,0,0,1,.09-.24.23.23,0,0,1,.11-.08.27.27,0,0,1,.13,0h2.11a.32.32,0,0,1,.25.1.36.36,0,0,1,.09.24Z"/><path fill="#fff" d="M10.32,14.1a.27.27,0,0,1,0,.13.44.44,0,0,1-.08.11l-.11.08-.13,0H8l-.13,0-.11-.08a.41.41,0,0,1-.08-.24V12.2a.27.27,0,0,1,0-.13.36.36,0,0,1,.07-.1.39.39,0,0,1,.1-.08l.13,0h2a.31.31,0,0,1,.24.1.39.39,0,0,1,.08.1.51.51,0,0,1,0,.13Zm-.12-3.93a.17.17,0,0,1,0,.12.41.41,0,0,1-.07.11.4.4,0,0,1-.23.08H8.1a.31.31,0,0,1-.34-.31L7.61,3.4a.36.36,0,0,1,.09-.24.23.23,0,0,1,.11-.08.27.27,0,0,1,.13,0h2.11a.32.32,0,0,1,.25.1.36.36,0,0,1,.09.24Z"/>`;
    } else if (key === 'best') {
      inner = `<path opacity="0.3" d="M9,.5a9,9,0,1,0,9,9A9,9,0,0,0,9,.5Z"/><path fill="#81B64C" d="M9,0a9,9,0,1,0,9,9A9,9,0,0,0,9,0Z"/><path opacity="0.2" d="M9,3.43a.5.5,0,0,0-.27.08.46.46,0,0,0-.17.22L7.24,7.17l-3.68.19a.52.52,0,0,0-.26.1.53.53,0,0,0-.16.23.45.45,0,0,0,0,.28.44.44,0,0,0,.15.23l2.86,2.32-1,3.56a.45.45,0,0,0,0,.28.46.46,0,0,0,.17.22.41.41,0,0,0,.26.09.43.43,0,0,0,.27-.08l3.09-2,3.09,2a.46.46,0,0,0,.53,0,.46.46,0,0,0,.17-.22.53.53,0,0,0,0-.28l-1-3.56L14.71,8.2A.44.44,0,0,0,14.86,8a.45.45,0,0,0,0-.28.53.53,0,0,0-.16-.23.52.52,0,0,0-.26-.1l-3.68-.2L9.44,3.73a.46.46,0,0,0-.17-.22A.5.5,0,0,0,9,3.43Z"/><path fill="#fff" d="M9,2.93A.5.5,0,0,0,8.73,3a.46.46,0,0,0-.17.22L7.24,6.67l-3.68.19A.52.52,0,0,0,3.3,7a.53.53,0,0,0-.16.23.45.45,0,0,0,0,.28.44.44,0,0,0,.15.23L6.15,10l-1,3.56a.45.45,0,0,0,0,.28.46.46,0,0,0,.17.22.41.41,0,0,0,.26.09.43.43,0,0,0,.27-.08l3.09-2,3.09,2a.46.46,0,0,0,.53,0,.46.46,0,0,0,.17-.22.53.53,0,0,0,0-.28l-1-3.56L14.71,7.7a.44.44,0,0,0,.15-.23.45.45,0,0,0,0-.28A.53.53,0,0,0,14.7,7a.52.52,0,0,0-.26-.1l-3.68-.2L9.44,3.23A.46.46,0,0,0,9.27,3,.5.5,0,0,0,9,2.93Z"/>`;
    } else if (key === 'excellent') {
      inner = `<path opacity="0.3" d="M9,.5a9,9,0,1,0,9,9A9,9,0,0,0,9,.5Z"/><path fill="#81B64C" d="M9,0a9,9,0,1,0,9,9A9,9,0,0,0,9,0Z"/><path fill="#fff" d="M13.79,10.84c0-.2.4-.53.4-.94S14,9.22,14,9.08a2.06,2.06,0,0,0,.18-.83,1,1,0,0,0-.3-.69,1.13,1.13,0,0,0-.55-.2,10.29,10.29,0,0,1-2.07,0c-.37-.23,0-1.18.18-1.7s.51-2.12-.77-2.43c-.69-.17-.66.37-.78.9-.05.21-.09.43-.13.57A5,5,0,0,1,7.05,7.73a1.57,1.57,0,0,1-.42.18v4.94A7.23,7.23,0,0,1,8,13c.52.12.91.25,1.44.33a11.11,11.11,0,0,0,1.62.16,6.65,6.65,0,0,0,1.18,0,1.09,1.09,0,0,0,1-.59.66.66,0,0,0,.06-.2,1.63,1.63,0,0,1,.07-.3c.13-.28.37-.3.5-.68S13.74,11,13.79,10.84Z"/><path fill="#fff" d="M5.49,7.59H4.31a.5.5,0,0,0-.5.5v4.56a.5.5,0,0,0,.5.5H5.49a.5.5,0,0,0,.5-.5V8.09A.5.5,0,0,0,5.49,7.59Z"/>`;
    } else if (key === 'good') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#95B776"/><path d="M5.2 9.4l2.5 2.5 5.3-5.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (key === 'forced') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#81B64C"/><path d="M5 9h7M9.5 5.8L12.8 9l-3.3 3.2" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (key === 'book') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#D5A47D"/><path d="M4.8 5.4c1.6 0 3.2.5 4.2 1.3 1-.8 2.6-1.3 4.2-1.3v7c-1.6 0-3.2.5-4.2 1.2-1-.7-2.6-1.2-4.2-1.2v-7z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><line x1="9" y1="6.7" x2="9" y2="13.5" stroke="#fff" stroke-width="1.4"/>`;
    } else if (key === 'brilliant') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#26C2A3"/><text x="9" y="13" text-anchor="middle" fill="#fff" font-family="Chess Sans,sans-serif" font-weight="800" font-size="11.5">!!</text>`;
    } else if (key === 'inaccuracy') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#F7C631"/><text x="9" y="12.8" text-anchor="middle" fill="#2b2615" font-family="Chess Sans,sans-serif" font-weight="800" font-size="11">?!</text>`;
    } else if (key === 'mistake') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#DD7C2C"/><text x="9" y="13.2" text-anchor="middle" fill="#fff" font-family="Chess Sans,sans-serif" font-weight="800" font-size="13">?</text>`;
    } else if (key === 'miss') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#FF7769"/><path d="M6 6l6 6M12 6l-6 6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    } else if (key === 'blunder') {
      inner = `<circle cx="9" cy="9.5" r="9" opacity="0.3"/><circle cx="9" cy="9" r="9" fill="#FA412D"/><text x="9" y="12.9" text-anchor="middle" fill="#fff" font-family="Chess Sans,sans-serif" font-weight="800" font-size="11">??</text>`;
    } else {
      inner = `<circle cx="9" cy="9" r="9" fill="${c.color}"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 18 19">${inner}</svg>`;
  }

  function cpToWinProb(cp, mateIn) {
    if (mateIn > 0) return 1.0;
    if (mateIn < 0) return 0.0;
    if (cp >= 29000) return 1.0;
    if (cp <= -29000) return 0.0;
    const clamped = Math.max(-2500, Math.min(2500, cp || 0));
    const w = 1 / (1 + Math.exp(-0.00368208 * clamped));
    return Math.max(0.001, Math.min(0.999, w));
  }

  function formatEvalText(cp, mateIn, isCheckmate, winner) {
    if (isCheckmate) {
      return winner === 'w' ? '1-0' : '0-1';
    }
    if (mateIn > 0) return 'M' + Math.abs(Math.round(mateIn));
    if (mateIn < 0) return '-M' + Math.abs(Math.round(mateIn));
    const pawns = (cp || 0) / 100;
    if (Math.abs(pawns) < 0.05) return '0.0';
    return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
  }

  function evalToBarPercent(cp, mateIn, isCheckmate, winner) {
    if (isCheckmate) return winner === 'w' ? 100 : 0;
    if (mateIn > 0) return 100;
    if (mateIn < 0) return 0;
    const pawns = (cp || 0) / 100;
    // Smooth logistic bar height (5%..95%) matching Chess.com feel
    const p = 50 + 50 * (2 / (1 + Math.exp(-0.42 * pawns)) - 1);
    return Math.max(4, Math.min(96, p));
  }

  function pvUciToSan(fen, uciList, maxPlies) {
    const { ChessBoard } = global.ChessCore;
    const b = new ChessBoard(fen);
    const out = [];
    const limit = Math.min(uciList ? uciList.length : 0, maxPlies || 8);
    for (let i = 0; i < limit; i++) {
      const moveNum = b.fullmove;
      const res = b.makeMove(uciList[i]);
      if (!res) break;
      out.push({ san: res.san, uci: res.uci, ply: moveNum, wasWhite: res.piece < 8 });
    }
    return out;
  }

  function formatPvString(fen, uciList, maxPlies) {
    const { ChessBoard, WHITE } = global.ChessCore;
    const b = new ChessBoard(fen);
    const parts = [];
    const limit = Math.min(uciList ? uciList.length : 0, maxPlies || 6);
    for (let i = 0; i < limit; i++) {
      const moveNum = b.fullmove;
      const isWhite = b.turn === WHITE;
      const res = b.makeMove(uciList[i]);
      if (!res) break;
      if (isWhite) {
        parts.push(`${moveNum}. ${res.san}`);
      } else if (i === 0) {
        parts.push(`${moveNum}... ${res.san}`);
      } else {
        parts.push(res.san);
      }
    }
    return parts.join(' ');
  }

  function computeMoveAccuracy(winLoss) {
    // Lichess published accuracy curve from Win% loss [0..1]
    const pctLoss = Math.max(0, winLoss * 100);
    const acc = 103.1668 * Math.exp(-0.04354 * pctLoss) - 3.1669;
    return Math.max(0, Math.min(100, acc));
  }

  function computeVolatilityWeights(winSeriesPct, totalMoves) {
    // Lichess sliding-window standard deviation weights clamped to [0.5, 12]
    const winSize = Math.max(2, Math.min(8, Math.round(totalMoves / 10)));
    const weights = [];
    for (let i = 0; i < winSeriesPct.length - 1; i++) {
      const start = Math.max(0, i - Math.floor(winSize / 2));
      const end = Math.min(winSeriesPct.length, start + winSize);
      const slice = winSeriesPct.slice(start, end);
      const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
      const variance = slice.reduce((s, v) => s + (v - mean) * (v - mean), 0) / slice.length;
      const stdDev = Math.sqrt(variance);
      weights.push(Math.max(0.5, Math.min(12, stdDev)));
    }
    return weights;
  }

  function aggregatePlayerAccuracy(accs, weights) {
    if (!accs.length) return 0;
    let weightedSum = 0, totalW = 0;
    let invSum = 0;
    for (let i = 0; i < accs.length; i++) {
      const w = weights && weights[i] !== undefined ? weights[i] : 1;
      weightedSum += accs[i] * w;
      totalW += w;
      invSum += 1 / Math.max(8, accs[i]);
    }
    const wAvg = totalW > 0 ? weightedSum / totalW : accs.reduce((a, b) => a + b, 0) / accs.length;
    const hMean = accs.length / invSum;
    return +((wAvg + hMean) / 2).toFixed(1);
  }

  function estimatePerformanceElo(accuracy, playerElo, opponentElo) {
    const base = opponentElo ? parseInt(opponentElo, 10) : (playerElo ? parseInt(playerElo, 10) : 1200);
    const ref = isNaN(base) ? 1200 : base;
    const delta = (accuracy - 75) * 18;
    return Math.max(100, Math.min(3200, Math.round((ref + delta) / 25) * 25));
  }

  const PIECE_NAMES_ES = { 1: 'un peón', 2: 'el Caballo', 3: 'el Alfil', 4: 'la Torre', 5: 'la Dama', 6: 'el Rey' };
  const PIECE_NAMES_EN = { 1: 'a pawn', 2: 'the Knight', 3: 'the Bishop', 4: 'the Rook', 5: 'the Queen', 6: 'the King' };

  function describeMoveMotifs(motifs) {
    if (!motifs) return { es: '', en: '' };
    const es = [];
    const en = [];

    if (motifs.isCheckmate) {
      es.push('da jaque mate inmediato');
      en.push('delivers immediate checkmate');
    } else if (motifs.isCastle) {
      if (motifs.castleSide === 'long') {
        es.push('enroca largo para asegurar al Rey y activar la Torre en la columna d');
        en.push('castles queenside to shelter the King and activate the Rook on the d-file');
      } else {
        es.push('enroca corto para proteger al Rey y conectar las torres');
        en.push('castles kingside to safeguard the King and connect the rooks');
      }
    } else {
      if (motifs.isPromotion && motifs.promoPt) {
        es.push(`corona ${PIECE_NAMES_ES[motifs.promoPt] || 'una pieza'}`);
        en.push(`promotes to ${PIECE_NAMES_EN[motifs.promoPt] || 'a piece'}`);
      }
      if (motifs.isFork) {
        es.push('crea un ataque doble sobre varias piezas');
        en.push('creates a double attack (fork)');
      } else if (motifs.createsPin) {
        es.push(`clava ${PIECE_NAMES_ES[motifs.createsPin.pinnedPt] || 'una pieza'} contra ${PIECE_NAMES_ES[motifs.createsPin.behindPt] || 'otra pieza'}`);
        en.push(`pins ${PIECE_NAMES_EN[motifs.createsPin.pinnedPt] || 'a piece'} against ${PIECE_NAMES_EN[motifs.createsPin.behindPt] || 'a higher-value piece'}`);
      }
      if (motifs.givesCheck) {
        es.push('da jaque ganando un tiempo');
        en.push('gives check with tempo');
      }
      if (motifs.hangingCapture && motifs.capturedPt) {
        es.push(`captura ${PIECE_NAMES_ES[motifs.capturedPt]} sin defensa`);
        en.push(`captures an undefended ${PIECE_NAMES_EN[motifs.capturedPt].replace(/^(the |a )/, '')}`);
      } else if (motifs.isCapture && motifs.capturedPt) {
        es.push(`captura ${PIECE_NAMES_ES[motifs.capturedPt]}`);
        en.push(`captures ${PIECE_NAMES_EN[motifs.capturedPt]}`);
      }
      if (motifs.savedFriendlyPt) {
        es.push(`defiende o retira ${PIECE_NAMES_ES[motifs.savedFriendlyPt]}`);
        en.push(`protects or rescues ${PIECE_NAMES_EN[motifs.savedFriendlyPt]}`);
      }
      if (motifs.developsPiece) {
        es.push(`desarrolla ${PIECE_NAMES_ES[motifs.movedPt]} hacia el juego activo`);
        en.push(`develops ${PIECE_NAMES_EN[motifs.movedPt]} into active play`);
      }
      if (motifs.rookOpenFile === 'open') {
        es.push('coloca la Torre en una columna abierta');
        en.push('places the Rook on an open file');
      } else if (motifs.rookOpenFile === 'semi') {
        es.push('ocupa una columna semiabierta con la Torre');
        en.push('claims a half-open file with the Rook');
      }
      if (motifs.passedPawnPush) {
        es.push('avanza un peón pasado peligroso');
        en.push('pushes a dangerous passed pawn');
      } else if (motifs.controlsCenter && !motifs.isCapture && !motifs.isFork && !motifs.developsPiece) {
        es.push('refuerza el control del centro');
        en.push('strengthens control of the center');
      }
    }

    return {
      es: es.slice(0, 2).join(' y '),
      en: en.slice(0, 2).join(' and ')
    };
  }

  function buildCoachText(info) {
    const {
      cls, san, bestSan, bestLineStr, isCheckmate, mateInBefore, mateInAfter,
      cpBefore, cpAfter, isWhite, timeSpentSec, openingName, motifs, bestMotifs
    } = info;

    const esParts = [];
    const enParts = [];
    const playedWhy = describeMoveMotifs(motifs);
    const bestWhy = describeMoveMotifs(bestMotifs);

    const hungLabelEs = (motifs && motifs.hungPiecePt)
      ? `${PIECE_NAMES_ES[motifs.hungPiecePt] || 'una pieza'}${motifs.hungPieceAlg ? ` en ${motifs.hungPieceAlg}` : ''}`
      : 'una pieza';
    const hungLabelEn = (motifs && motifs.hungPiecePt)
      ? `${PIECE_NAMES_EN[motifs.hungPiecePt] || 'a piece'}${motifs.hungPieceAlg ? ` on ${motifs.hungPieceAlg}` : ''}`
      : 'a piece';

    if (isCheckmate) {
      esParts.push(`¡Jaque mate con ${san}! Partida decidida.`);
      enParts.push(`Checkmate with ${san}! Game over.`);
    } else if (cls === 'book') {
      esParts.push(openingName ? `Movimiento teórico de la ${openingName}.` : `Movimiento estándar de apertura.`);
      enParts.push(openingName ? `Theoretical book move in the ${openingName}.` : `Standard opening book move.`);
      if (playedWhy.es) {
        esParts.push(playedWhy.es.charAt(0).toUpperCase() + playedWhy.es.slice(1) + '.');
        enParts.push(playedWhy.en.charAt(0).toUpperCase() + playedWhy.en.slice(1) + '.');
      }
    } else if (cls === 'forced') {
      esParts.push(`${san} es la única jugada legal disponible en esta posición.`);
      enParts.push(`${san} is the only legal move available in this position.`);
    } else if (cls === 'brilliant') {
      esParts.push(`¡Sacrificio brillante con ${san}! Entrega material para crear una iniciativa táctica decisiva.`);
      enParts.push(`Brilliant sacrifice with ${san}! Sacrifices material for a decisive tactical initiative.`);
      if (playedWhy.es) {
        esParts.push(playedWhy.es.charAt(0).toUpperCase() + playedWhy.es.slice(1) + '.');
        enParts.push(playedWhy.en.charAt(0).toUpperCase() + playedWhy.en.slice(1) + '.');
      }
    } else if (cls === 'great') {
      esParts.push(`¡Jugada genial! ${san} era la única jugada que mantiene la ventaja o salva la posición${playedWhy.es ? `: ${playedWhy.es}` : ''}.`);
      enParts.push(`Great move! ${san} was the only move to keep the advantage or hold the position${playedWhy.en ? ` — ${playedWhy.en}` : ''}.`);
    } else if (cls === 'best') {
      if (mateInAfter && ((isWhite && mateInAfter > 0) || (!isWhite && mateInAfter < 0))) {
        const m = Math.abs(mateInAfter);
        esParts.push(`¡La mejor jugada! ${san} fuerza jaque mate en ${m}.`);
        enParts.push(`Best move! ${san} forces checkmate in ${m}.`);
      } else if (playedWhy.es) {
        esParts.push(`¡La mejor jugada! ${san} ${playedWhy.es}.`);
        enParts.push(`Best move! ${san} ${playedWhy.en}.`);
      } else {
        esParts.push(`${san} es la mejor jugada según el motor, manteniendo la iniciativa óptima.`);
        enParts.push(`${san} is the engine's top choice, keeping optimal coordination.`);
      }
    } else if (cls === 'excellent') {
      esParts.push(`${san} es una jugada excelente${playedWhy.es ? ` que ${playedWhy.es}` : ''}.${bestSan && bestSan !== san ? ` Prácticamente igual de fuerte que ${bestSan}.` : ''}`);
      enParts.push(`${san} is an excellent move${playedWhy.en ? ` that ${playedWhy.en}` : ''}.${bestSan && bestSan !== san ? ` Virtually as strong as ${bestSan}.` : ''}`);
    } else if (cls === 'good') {
      esParts.push(`${san} es una jugada sólida${playedWhy.es ? `: ${playedWhy.es}` : ''}.${bestSan && bestSan !== san ? ` ${bestSan} era ligeramente más precisa${bestWhy.es ? ` (${bestWhy.es})` : ''}.` : ''}`);
      enParts.push(`${san} is a solid move${playedWhy.en ? ` that ${playedWhy.en}` : ''}.${bestSan && bestSan !== san ? ` ${bestSan} was slightly sharper${bestWhy.en ? ` (${bestWhy.en})` : ''}.` : ''}`);
    } else if (cls === 'inaccuracy') {
      esParts.push(`Imprecisión con ${san}${playedWhy.es ? ` (aunque ${playedWhy.es})` : ''}. Mejor era ${bestSan || '?'}${bestWhy.es ? `, que ${bestWhy.es}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
      enParts.push(`Inaccuracy with ${san}${playedWhy.en ? ` (even though it ${playedWhy.en})` : ''}. Better was ${bestSan || '?'}${bestWhy.en ? `, which ${bestWhy.en}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
    } else if (cls === 'mistake') {
      if (motifs && motifs.leavesSelfHanging) {
        esParts.push(`Error con ${san}: deja ${hungLabelEs} vulnerable. Mejor era ${bestSan || '?'}${bestWhy.es ? ` (${bestWhy.es})` : ''}.`);
        enParts.push(`Mistake with ${san}: leaves ${hungLabelEn} vulnerable. Best was ${bestSan || '?'}${bestWhy.en ? ` (${bestWhy.en})` : ''}.`);
      } else {
        esParts.push(`Error con ${san}: cede ventaja importante. La mejor era ${bestSan || '?'}${bestWhy.es ? `, que ${bestWhy.es}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
        enParts.push(`Mistake with ${san}: gives away significant advantage. Best was ${bestSan || '?'}${bestWhy.en ? `, which ${bestWhy.en}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
      }
    } else if (cls === 'miss') {
      const hadMate = mateInBefore && ((isWhite && mateInBefore > 0) || (!isWhite && mateInBefore < 0));
      if (hadMate) {
        esParts.push(`Oportunidad perdida: se escapó un mate forzado con ${bestSan || '?'}.`);
        enParts.push(`Missed win: missed a forced checkmate starting with ${bestSan || '?'}.`);
      } else {
        esParts.push(`Oportunidad perdida con ${san}. Había una continuación ganadora con ${bestSan || '?'}${bestWhy.es ? ` que ${bestWhy.es}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
        enParts.push(`Missed opportunity with ${san}. ${bestSan || '?'} won decisively${bestWhy.en ? ` — it ${bestWhy.en}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
      }
    } else if (cls === 'blunder') {
      const allowedMate = mateInAfter && ((isWhite && mateInAfter < 0) || (!isWhite && mateInAfter > 0));
      if (allowedMate) {
        esParts.push(`Error grave (${san}): permite jaque mate en ${Math.abs(mateInAfter)}. Era necesario ${bestSan || '?'}${bestWhy.es ? ` (${bestWhy.es})` : ''}.`);
        enParts.push(`Blunder (${san}): allows checkmate in ${Math.abs(mateInAfter)}. Needed ${bestSan || '?'}${bestWhy.en ? ` (${bestWhy.en})` : ''}.`);
      } else if (motifs && motifs.leavesSelfHanging) {
        esParts.push(`Error grave (${san}): deja ${hungLabelEs} colgada. Mejor era ${bestSan || '?'}${bestWhy.es ? `, que ${bestWhy.es}` : ''}.`);
        enParts.push(`Blunder (${san}): leaves ${hungLabelEn} hanging. Best was ${bestSan || '?'}${bestWhy.en ? `, which ${bestWhy.en}` : ''}.`);
      } else {
        const evalB = formatEvalText(cpBefore, mateInBefore);
        const evalA = formatEvalText(cpAfter, mateInAfter);
        esParts.push(`Error grave (${san}): la evaluación cambia de ${evalB} a ${evalA}. Mejor era ${bestSan || '?'}${bestWhy.es ? `, que ${bestWhy.es}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
        enParts.push(`Blunder (${san}): evaluation swings from ${evalB} to ${evalA}. Best was ${bestSan || '?'}${bestWhy.en ? `, which ${bestWhy.en}` : ''}${bestLineStr ? ` (${bestLineStr})` : ''}.`);
      }
    }

    if (typeof timeSpentSec === 'number' && timeSpentSec <= 1.8 && (cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder')) {
      esParts.push(`Jugada muy rápida (${timeSpentSec.toFixed(1)}s) — convenía pensar más.`);
      enParts.push(`Played quickly (${timeSpentSec.toFixed(1)}s) — worth spending more time.`);
    }

    return { es: esParts.join(' '), en: enParts.join(' '), bestWhyEs: bestWhy.es, bestWhyEn: bestWhy.en };
  }

  /**
   * Takes game object and engine evaluation results keyed by node id (or ply index),
   * computes all move classifications, accuracy, phase breakdown, and key moments.
   */
  function analyzeGameNodes(game, posResultsByPly) {
    const { ChessBoard, getMainLineNodes, lookupOpening } = global.ChessCore;
    const nodes = getMainLineNodes(game.root);
    const board = new ChessBoard(game.startFen);

    const whiteCounts = {}, blackCounts = {};
    for (const k of Object.keys(CLASSIFICATIONS)) {
      whiteCounts[k] = 0; blackCounts[k] = 0;
    }

    const whiteAccs = [], blackAccs = [];
    const whiteWps = [], blackWps = [];
    const whiteCpLosses = [], blackCpLosses = [];
    const phaseAcc = {
      w: { opening: [], middlegame: [], endgame: [] },
      b: { opening: [], middlegame: [], endgame: [] }
    };

    const clampCpForAcpl = (cp, mateIn) => {
      if (mateIn > 0) return 1000;
      if (mateIn < 0) return -1000;
      return Math.max(-1000, Math.min(1000, cp || 0));
    };

    let detectedOpening = game.opening ? { eco: game.eco || '', name: game.opening } : null;
    const evalSeries = []; // index 0 = start pos, 1..N = after each move
    const keyMoments = [];

    // Helper to extract white-POV eval from a position search result
    function getPosEval(res) {
      if (!res || !res.lines || !res.lines.length) {
        return { cp: 0, mateIn: 0, bestUci: null, pv: [], secondCp: 0, secondMateIn: 0, legalCount: 20, isCheckmate: false, isStalemate: false, winner: null };
      }
      const l1 = res.lines[0];
      const l2 = res.lines[1] || null;
      return {
        cp: l1.cp || 0,
        mateIn: l1.mateIn || 0,
        bestUci: l1.bestMove || null,
        pv: l1.pv || [],
        secondCp: l2 ? (l2.cp || 0) : l1.cp,
        secondMateIn: l2 ? (l2.mateIn || 0) : l1.mateIn,
        legalCount: res.legalCount !== undefined ? res.legalCount : 20,
        isCheckmate: !!res.isCheckmate,
        isStalemate: !!res.isStalemate,
        winner: res.winner || null
      };
    }

    const startEval = getPosEval(posResultsByPly[0]);
    game.root.analysis = {
      cp: startEval.cp,
      mateIn: startEval.mateIn,
      evalText: formatEvalText(startEval.cp, startEval.mateIn),
      winWhite: cpToWinProb(startEval.cp, startEval.mateIn),
      bestUci: startEval.bestUci,
      pv: startEval.pv
    };
    evalSeries.push({
      ply: 0,
      cp: startEval.cp,
      mateIn: startEval.mateIn,
      winWhite: game.root.analysis.winWhite,
      cls: null
    });

    let prevCls = null;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const isWhite = (node.ply % 2 === 1);
      const beforeFen = board.getFen();
      const beforeEval = getPosEval(posResultsByPly[i]);
      const afterEval = getPosEval(posResultsByPly[i + 1]);

      // Determine game phase based on remaining non-pawn material on board before move
      let nonPawnPts = 0;
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const p = board.board[(r << 4) | f];
          const pt = p & 7;
          if (pt === 2 || pt === 3) nonPawnPts += 3;
          else if (pt === 4) nonPawnPts += 5;
          else if (pt === 5) nonPawnPts += 9;
        }
      }
      const phase = node.ply <= 14 && nonPawnPts >= 48 ? 'opening' : (nonPawnPts <= 22 ? 'endgame' : 'middlegame');

      // Check tactical sacrifice & motifs BEFORE advancing board
      const isSac = board.isTacticalSacrifice(board.uciToMove(node.uci));
      const motifs = board.detectMoveMotifs ? board.detectMoveMotifs(node.uci) : {};
      const bestMotifs = (beforeEval.bestUci && board.detectMoveMotifs)
        ? board.detectMoveMotifs(beforeEval.bestUci)
        : {};

      // Best move SAN in before position
      let bestSan = null;
      if (beforeEval.bestUci) {
        const bm = board.uciToMove(beforeEval.bestUci);
        if (bm) bestSan = board.moveToSan(bm);
      }
      const bestLineStr = beforeEval.pv.length ? formatPvString(beforeFen, beforeEval.pv, 5) : '';

      // Advance board
      board.makeMove(node.uci);
      const bookHit = node.ply <= 28 ? lookupOpening(board) : null;
      if (bookHit) {
        detectedOpening = bookHit;
      }

      // Compute win probabilities from MOVER's perspective
      const moverBestWin = isWhite
        ? cpToWinProb(beforeEval.cp, beforeEval.mateIn)
        : 1 - cpToWinProb(beforeEval.cp, beforeEval.mateIn);

      const moverSecondWin = isWhite
        ? cpToWinProb(beforeEval.secondCp, beforeEval.secondMateIn)
        : 1 - cpToWinProb(beforeEval.secondCp, beforeEval.secondMateIn);

      let moverAfterWin;
      if (afterEval.isCheckmate) {
        moverAfterWin = afterEval.winner === (isWhite ? 'w' : 'b') ? 1.0 : 0.0;
      } else if (afterEval.isStalemate) {
        moverAfterWin = 0.5;
      } else {
        moverAfterWin = isWhite
          ? cpToWinProb(afterEval.cp, afterEval.mateIn)
          : 1 - cpToWinProb(afterEval.cp, afterEval.mateIn);
      }

      const playedBest = beforeEval.bestUci === node.uci || node.isCheckmate;
      const loss = playedBest ? 0 : Math.max(0, moverBestWin - moverAfterWin);
      const gapToSecond = beforeEval.legalCount >= 2 ? Math.max(0, moverBestWin - moverSecondWin) : 0;

      const moverCpBefore = (isWhite ? 1 : -1) * clampCpForAcpl(beforeEval.cp, beforeEval.mateIn);
      const moverCpAfter = afterEval.isCheckmate
        ? (afterEval.winner === (isWhite ? 'w' : 'b') ? 1000 : -1000)
        : (afterEval.isStalemate ? 0 : (isWhite ? 1 : -1) * clampCpForAcpl(afterEval.cp, afterEval.mateIn));
      const cpLoss = playedBest ? 0 : Math.max(0, moverCpBefore - moverCpAfter);

      // Classify move (calibrated Win% loss thresholds)
      let cls = 'good';
      if (beforeEval.legalCount === 1) {
        cls = 'forced';
      } else if (bookHit && node.ply <= 28 && loss <= 0.16) {
        cls = 'book';
      } else if (node.isCheckmate) {
        cls = gapToSecond >= 0.14 ? 'great' : 'best';
      } else if (isSac && loss <= 0.025 && moverAfterWin >= 0.44 && moverBestWin < 0.96 && (gapToSecond >= 0.05 || beforeEval.legalCount > 3)) {
        cls = 'brilliant';
      } else if (loss <= 0.018 && gapToSecond >= 0.13 && moverBestWin >= 0.45 && moverBestWin < 0.98) {
        cls = 'great';
      } else if (playedBest || loss <= 0.012) {
        cls = 'best';
      } else if (loss <= 0.032) {
        cls = 'excellent';
      } else if (loss <= 0.065) {
        cls = 'good';
      } else if (loss <= 0.115) {
        cls = 'inaccuracy';
      } else if (loss <= 0.21) {
        const oppBlundered = prevCls === 'blunder' || prevCls === 'mistake';
        if ((moverBestWin >= 0.72 || (beforeEval.mateIn && ((isWhite && beforeEval.mateIn > 0) || (!isWhite && beforeEval.mateIn < 0)))) && moverAfterWin >= 0.42) {
          cls = 'miss';
        } else if (oppBlundered && moverBestWin >= 0.65 && moverAfterWin >= 0.45) {
          cls = 'miss';
        } else {
          cls = 'mistake';
        }
      } else {
        const hadClearWin = moverBestWin >= 0.78 && moverAfterWin >= 0.44 && !(afterEval.mateIn && ((isWhite && afterEval.mateIn < 0) || (!isWhite && afterEval.mateIn > 0)));
        cls = hadClearWin && loss < 0.30 ? 'miss' : 'blunder';
      }

      const acc = (cls === 'book' || cls === 'forced' || cls === 'best' || cls === 'great' || cls === 'brilliant')
        ? (cls === 'book' || cls === 'forced' ? 100 : Math.max(96, computeMoveAccuracy(loss)))
        : computeMoveAccuracy(loss);

      if (isWhite) {
        whiteCounts[cls]++;
        whiteAccs.push(acc);
        whiteWps.push(moverBestWin);
        whiteCpLosses.push(cpLoss);
        phaseAcc.w[phase].push(acc);
      } else {
        blackCounts[cls]++;
        blackAccs.push(acc);
        blackWps.push(moverBestWin);
        blackCpLosses.push(cpLoss);
        phaseAcc.b[phase].push(acc);
      }

      const coach = buildCoachText({
        cls,
        san: node.san,
        bestSan,
        bestLineStr,
        isCheckmate: node.isCheckmate,
        mateInBefore: beforeEval.mateIn,
        mateInAfter: afterEval.mateIn,
        cpBefore: beforeEval.cp,
        cpAfter: afterEval.cp,
        isWhite,
        timeSpentSec: node.timeSpentSec,
        openingName: detectedOpening ? detectedOpening.name : '',
        loss,
        motifs,
        bestMotifs
      });

      const evalText = formatEvalText(afterEval.cp, afterEval.mateIn, afterEval.isCheckmate, afterEval.winner);
      const winWhite = afterEval.isCheckmate
        ? (afterEval.winner === 'w' ? 1 : 0)
        : cpToWinProb(afterEval.cp, afterEval.mateIn);

      node.analysis = {
        cls,
        nag: CLASSIFICATIONS[cls].nag,
        loss,
        accuracy: +acc.toFixed(1),
        cp: afterEval.cp,
        mateIn: afterEval.mateIn,
        evalText,
        winWhite,
        bestUci: beforeEval.bestUci,
        bestSan,
        bestPv: beforeEval.pv,
        bestLineStr,
        afterBestUci: afterEval.bestUci,
        afterPv: afterEval.pv,
        coachEs: coach.es,
        coachEn: coach.en,
        bestWhyEs: coach.bestWhyEs || '',
        bestWhyEn: coach.bestWhyEn || '',
        phase,
        moverBestWin
      };

      evalSeries.push({
        ply: node.ply,
        cp: afterEval.cp,
        mateIn: afterEval.mateIn,
        winWhite,
        cls,
        san: node.san
      });

      if (cls === 'brilliant' || cls === 'great' || cls === 'blunder' || cls === 'miss' || cls === 'mistake') {
        const importance = (cls === 'brilliant' ? 1.5 : (cls === 'blunder' ? 1.4 : (cls === 'great' ? 1.2 : 1.0))) * (0.25 + loss);
        keyMoments.push({
          node,
          ply: node.ply,
          san: node.san,
          cls,
          importance,
          loss
        });
      }

      prevCls = cls;
    }

    const allWeights = computeVolatilityWeights(evalSeries.map((e) => e.winWhite * 100), nodes.length);
    const whiteWeights = [], blackWeights = [];
    for (let i = 0; i < nodes.length; i++) {
      const w = allWeights[i] !== undefined ? allWeights[i] : 1;
      if (nodes[i].ply % 2 === 1) whiteWeights.push(w);
      else blackWeights.push(w);
    }

    const whiteAccuracy = aggregatePlayerAccuracy(whiteAccs, whiteWeights);
    const blackAccuracy = aggregatePlayerAccuracy(blackAccs, blackWeights);

    function avgArr(arr) {
      if (!arr.length) return null;
      return +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1);
    }

    keyMoments.sort((a, b) => b.importance - a.importance);

    const whiteAcpl = whiteCpLosses.length
      ? Math.round(whiteCpLosses.reduce((a, b) => a + b, 0) / whiteCpLosses.length)
      : 0;
    const blackAcpl = blackCpLosses.length
      ? Math.round(blackCpLosses.reduce((a, b) => a + b, 0) / blackCpLosses.length)
      : 0;

    return {
      whiteAccuracy,
      blackAccuracy,
      whiteAcpl,
      blackAcpl,
      whiteEstElo: estimatePerformanceElo(whiteAccuracy, game.whiteElo, game.blackElo),
      blackEstElo: estimatePerformanceElo(blackAccuracy, game.blackElo, game.whiteElo),
      whiteCounts,
      blackCounts,
      phases: {
        w: {
          opening: avgArr(phaseAcc.w.opening),
          middlegame: avgArr(phaseAcc.w.middlegame),
          endgame: avgArr(phaseAcc.w.endgame)
        },
        b: {
          opening: avgArr(phaseAcc.b.opening),
          middlegame: avgArr(phaseAcc.b.middlegame),
          endgame: avgArr(phaseAcc.b.endgame)
        }
      },
      evalSeries,
      keyMoments: keyMoments.slice(0, 10).sort((a, b) => a.ply - b.ply),
      detectedOpening: detectedOpening || { eco: game.eco || '', name: game.opening || '' }
    };
  }

  function evaluateRetryAttempt(mistakeNode, playedUci, playedSan, afterEvalRes) {
    const ana = mistakeNode.analysis;
    if (!ana) return { status: 'try_again', msgEs: 'Intenta otra jugada.', msgEn: 'Try another move.' };
    if (playedUci === ana.bestUci) {
      return {
        status: 'perfect',
        cls: 'best',
        msgEs: `¡Exacto! ${playedSan} es la mejor jugada de la posición.`,
        msgEn: `Spot on! ${playedSan} is the best move in the position.`
      };
    }
    const isWhite = mistakeNode.ply % 2 === 1;
    let moverAfterWin = 0.5;
    if (afterEvalRes.isCheckmate) {
      moverAfterWin = afterEvalRes.winner === (isWhite ? 'w' : 'b') ? 1.0 : 0.0;
    } else if (!afterEvalRes.isStalemate && afterEvalRes.lines && afterEvalRes.lines[0]) {
      const l1 = afterEvalRes.lines[0];
      moverAfterWin = isWhite ? cpToWinProb(l1.cp, l1.mateIn) : 1 - cpToWinProb(l1.cp, l1.mateIn);
    }
    const loss = Math.max(0, (ana.moverBestWin || 0.5) - moverAfterWin);
    if (loss <= 0.032) {
      return {
        status: 'good',
        cls: 'excellent',
        msgEs: `¡Muy bien! ${playedSan} es una alternativa excelente (la mejor era ${ana.bestSan}).`,
        msgEn: `Nice! ${playedSan} is an excellent alternative (best was ${ana.bestSan}).`
      };
    }
    const bestPieceMap = { K: 'el Rey', Q: 'la Dama', R: 'la Torre', B: 'el Alfil', N: 'el Caballo' };
    const hintEs = ana.bestSan && bestPieceMap[ana.bestSan[0]] ? `Pista: prueba mover ${bestPieceMap[ana.bestSan[0]]}.` : 'Pista: mira una jugada de peón o táctica.';
    const bestPieceMapEn = { K: 'the King', Q: 'the Queen', R: 'the Rook', B: 'the Bishop', N: 'the Knight' };
    const hintEn = ana.bestSan && bestPieceMapEn[ana.bestSan[0]] ? `Hint: consider moving ${bestPieceMapEn[ana.bestSan[0]]}.` : 'Hint: look at a pawn move or tactical shot.';
    return {
      status: 'try_again',
      cls: loss > 0.15 ? 'blunder' : 'inaccuracy',
      msgEs: `${playedSan} aún cede ventaja. ${hintEs}`,
      msgEn: `${playedSan} still gives away advantage. ${hintEn}`
    };
  }

  global.ChessAnalyzer = {
    CLASSIFICATIONS,
    getClassificationSvg,
    cpToWinProb,
    formatEvalText,
    evalToBarPercent,
    pvUciToSan,
    formatPvString,
    describeMoveMotifs,
    analyzeGameNodes,
    evaluateRetryAttempt
  };
})(window);
