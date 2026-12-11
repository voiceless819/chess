/**
 * default-game.js
 * Pre-extracted game from "Play Chess Online for FREE - 2 Player Chess - Chess.com.html"
 * plus curated classic sample games for immediate testing.
 */
(function (global) {
  'use strict';

  // Exact game saved in the workspace HTML file (Game ID 187431375594)
  const SAVED_HTML_GAME = {
    id: 'saved-html-game',
    title: 'Tataro_M vs HighestTourism (HTML guardado)',
    white: 'Tataro_M',
    whiteElo: '214',
    whiteAvatar: 'assets/avatar-white.jpg',
    black: 'HighestTourism',
    blackElo: '160',
    blackAvatar: 'assets/avatar-black.gif',
    timeControl: '5 min',
    baseTimeSec: 300,
    incSec: 0,
    result: '1-0',
    opening: 'Réti Opening: Queenside Fianchetto Variation',
    eco: 'A04',
    moves: [
      { san: 'Nf3', t: 5.3 }, { san: 'b6', t: 1.0 },
      { san: 'd4', t: 1.9 }, { san: 'Bb7', t: 0.9 },
      { san: 'Ne5', t: 11.8 }, { san: 'g6', t: 1.0 },
      { san: 'b4', t: 10.4 }, { san: 'Bg7', t: 1.8 },
      { san: 'Ba3', t: 5.8 }, { san: 'c5', t: 2.0 },
      { san: 'bxc5', t: 1.9 }, { san: 'bxc5', t: 1.3 },
      { san: 'dxc5', t: 1.0 }, { san: 'Bxe5', t: 2.7 },
      { san: 'c3', t: 7.9 }, { san: 'Bg7', t: 5.0 },
      { san: 'Nd2', t: 6.0 }, { san: 'Na6', t: 1.7 },
      { san: 'Rb1', t: 11.8 }, { san: 'Nf6', t: 8.8 },
      { san: 'Rxb7', t: 6.8 }, { san: 'Qc8', t: 8.4 },
      { san: 'Rb6', t: 13.0 }, { san: 'Nc7', t: 6.8 },
      { san: 'Rb5', t: 8.2 }, { san: 'Nxb5', t: 2.4 },
      { san: 'c4', t: 4.8 }, { san: 'Nxa3', t: 2.9 },
      { san: 'Qa4', t: 13.8 }, { san: 'Nc2+', t: 13.8 },
      { san: 'Qxc2', t: 3.7 }, { san: 'Ng4', t: 5.8 },
      { san: 'f3', t: 13.9 }, { san: 'Ne5', t: 3.2 },
      { san: 'g4', t: 11.6 }, { san: 'Qxc5', t: 3.8 },
      { san: 'Qb3', t: 8.1 }, { san: 'Rc8', t: 4.0 },
      { san: 'e4', t: 13.7 }, { san: 'Nxc4', t: 31.7 },
      { san: 'Nxc4', t: 11.3 }, { san: 'Rb8', t: 14.4 },
      { san: 'Qxb8+', t: 12.5 }, { san: 'Qc8', t: 5.6 },
      { san: 'Qxc8#', t: 5.7 }
    ]
  };

  function buildSavedHtmlGame() {
    const { ChessBoard, START_FEN } = global.ChessCore;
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
    let wClock = SAVED_HTML_GAME.baseTimeSec;
    let bClock = SAVED_HTML_GAME.baseTimeSec;
    let idCounter = 1;

    for (let i = 0; i < SAVED_HTML_GAME.moves.length; i++) {
      const mInfo = SAVED_HTML_GAME.moves[i];
      const res = board.makeMove(mInfo.san);
      if (!res) continue;
      const ply = i + 1;
      let clockSec;
      if (ply % 2 === 1) {
        wClock = Math.max(0, +(wClock - mInfo.t).toFixed(1));
        clockSec = wClock;
      } else {
        bClock = Math.max(0, +(bClock - mInfo.t).toFixed(1));
        clockSec = bClock;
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
        timeSpentSec: mInfo.t,
        clockSec,
        parent: cur,
        children: [],
        comment: ''
      };
      cur.children.push(node);
      cur = node;
    }

    return {
      headers: {
        Event: 'Live Chess (HTML Guardado)',
        Site: 'Chess.com',
        White: SAVED_HTML_GAME.white,
        Black: SAVED_HTML_GAME.black,
        WhiteElo: SAVED_HTML_GAME.whiteElo,
        BlackElo: SAVED_HTML_GAME.blackElo,
        TimeControl: '300+0',
        Result: SAVED_HTML_GAME.result,
        ECO: SAVED_HTML_GAME.eco,
        Opening: SAVED_HTML_GAME.opening
      },
      white: SAVED_HTML_GAME.white,
      whiteElo: SAVED_HTML_GAME.whiteElo,
      whiteAvatar: SAVED_HTML_GAME.whiteAvatar,
      black: SAVED_HTML_GAME.black,
      blackElo: SAVED_HTML_GAME.blackElo,
      blackAvatar: SAVED_HTML_GAME.blackAvatar,
      timeControl: SAVED_HTML_GAME.timeControl,
      baseTimeSec: SAVED_HTML_GAME.baseTimeSec,
      incSec: SAVED_HTML_GAME.incSec,
      result: SAVED_HTML_GAME.result,
      opening: SAVED_HTML_GAME.opening,
      eco: SAVED_HTML_GAME.eco,
      startFen: START_FEN,
      root,
      source: 'saved-html'
    };
  }

  function buildFreeBoardGame() {
    const { ChessBoard, START_FEN } = global.ChessCore;
    const b = new ChessBoard(START_FEN);
    return {
      headers: {
        Event: 'Análisis Libre',
        Site: 'Local',
        White: 'Blancas',
        Black: 'Negras',
        Result: '*'
      },
      white: 'Blancas',
      whiteElo: '',
      black: 'Negras',
      blackElo: '',
      timeControl: '',
      baseTimeSec: 0,
      incSec: 0,
      result: '*',
      opening: '',
      eco: '',
      startFen: START_FEN,
      root: {
        id: 'root',
        ply: 0,
        san: null,
        uci: null,
        fen: b.getFen(),
        turn: b.turn,
        parent: null,
        children: [],
        comment: ''
      },
      source: 'free-board'
    };
  }

  const SAMPLE_PGNS = [
    {
      id: 'opera-game',
      label: 'Morphy vs Duque de Brunswick (1858 - La Ópera)',
      pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[WhiteElo "2600"]
[BlackElo "1900"]
[ECO "C41"]
[Opening "Philidor Defense"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`
    },
    {
      id: 'kasparov-topalov',
      label: 'Kasparov vs Topalov (Wijk aan Zee 1999)',
      pgn: `[Event "Hoogovens Group A"]
[Site "Wijk aan Zee NED"]
[Date "1999.01.20"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[WhiteElo "2812"]
[BlackElo "2700"]
[ECO "B07"]
[Opening "Pirc Defense"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`
    },
    {
      id: 'game-of-century',
      label: 'Donald Byrne vs Bobby Fischer (1956 - Partida del Siglo)',
      pgn: `[Event "Third Rosenwald Trophy"]
[Site "New York, NY USA"]
[Date "1956.10.17"]
[White "Donald Byrne"]
[Black "Robert James Fischer"]
[WhiteElo "2450"]
[BlackElo "2600"]
[ECO "D92"]
[Opening "Grünfeld Defense"]
[Result "0-1"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`
    },
    {
      id: 'immortal-game',
      label: 'Anderssen vs Kieseritzky (1851 - La Inmortal)',
      pgn: `[Event "London (Casual)"]
[Site "London ENG"]
[Date "1851.06.21"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[WhiteElo "2550"]
[BlackElo "2450"]
[ECO "C33"]
[Opening "King's Gambit Accepted: Bishop's Gambit"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`
    },
    {
      id: 'fool-tactical',
      label: 'Partida Rápida con Error Táctico (Ejemplo Didáctico)',
      pgn: `[Event "Rapid Example"]
[White "Jugador Blancas"]
[Black "Jugador Negras"]
[WhiteElo "1450"]
[BlackElo "1480"]
[TimeControl "600+0"]
[Result "1-0"]

1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bc4 e6 7. Bb3 b5 8. O-O Be7 9. Qf3 Qc7 10. Qg3 O-O 11. Bh6 Nh5 12. Qg4 Qc5 13. Nf5 exf5 14. Qxh5 gxh6 15. Nd5 Bg5 16. h4 Bd8 17. Qxh6 fxe4 18. Nf6+ Bxf6 19. Qxf6 Nd7 20. Qh6 Ne5 21. Rad1 Ng4 22. Qf4 Qe5 23. Qxe5 Nxe5 24. Rxd6 1-0`
    }
  ];

  function buildDefaultGame() {
    return global.ChessCore.parsePgn(SAMPLE_PGNS[0].pgn);
  }

  global.DefaultGames = {
    SAVED_HTML_GAME,
    buildSavedHtmlGame,
    buildFreeBoardGame,
    buildDefaultGame,
    SAMPLE_PGNS
  };
})(window);
