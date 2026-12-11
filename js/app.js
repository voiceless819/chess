/**
 * app.js
 * Main application controller for Chess.com Game Analyzer.
 * Connects ChessCore, DefaultGames, ChessEngine, ChessAnalyzer, and ChessBoardUI.
 */
(function (global) {
  'use strict';

  const {
    ChessBoard, START_FEN, PIECE_CODE_TO_ASSET,
    getMainLineNodes, lookupOpening, splitPgnGames, parsePgn, parseChessComHtml, exportAnnotatedPgn
  } = global.ChessCore;

  const {
    CLASSIFICATIONS, getClassificationSvg, formatEvalText,
    evalToBarPercent, pvUciToSan, formatPvString, describeMoveMotifs, analyzeGameNodes, evaluateRetryAttempt
  } = global.ChessAnalyzer;

  const PREFS_KEY = 'chessAnalyzerPrefs_v1';
  const HISTORY_KEY = 'chessAnalyzerHistory_v1';
  const PLAY_SPEEDS = [
    { label: '1x', ms: 780 },
    { label: '1.5x', ms: 520 },
    { label: '2x', ms: 340 },
    { label: '0.5x', ms: 1350 }
  ];

  const I18N = {
    es: {
      appSubtitle: 'Game Analyzer',
      tabReview: 'Revisión',
      tabAnalysis: 'Análisis',
      tabImport: 'Cargar PGN',
      tabImportShort: 'Importar',
      btnFreeBoard: 'Tablero libre',
      btnFlipBoardShort: 'Rotar tablero',
      btnFreeShort: 'Libre',
      btnFlipShort: 'Rotar',
      flipBoardOpt: 'Rotar tablero (Negras abajo)',
      settingsTitle: 'Configuración del tablero',
      boardTheme: 'Tablero',
      pieceTheme: 'Piezas',
      showArrow: 'Flecha mejor jugada',
      showThreat: 'Flecha de amenaza',
      showBadges: 'Insignias en tablero',
      showCoords: 'Coordenadas',
      soundFx: 'Efectos de sonido',
      soundPack: 'Estilo de sonido',
      soundVolume: 'Volumen',
      tierFast: 'Rápido',
      tierStandard: 'Estándar',
      tierDeep: 'Profundo',
      btnAnalyze: 'Analizar',
      btnReanalyze: 'Re-analizar',
      btnStop: 'Detener',
      btnShowBest: 'Ver mejor jugada',
      btnBackMainline: 'Volver a partida',
      btnDeleteVar: 'Borrar variante',
      btnRetryMove: 'Reintentar',
      btnPracticeMistakes: 'Practicar errores',
      retryModeTitle: 'Modo Reintentar',
      btnCancelRetry: 'Salir',
      btnRevealBest: 'Ver solución',
      btnNextMistake: 'Siguiente error',
      retryPromptW: 'Juegan Blancas — encuentra una mejor jugada que {san}.',
      retryPromptB: 'Juegan Negras — encuentra una mejor jugada que {san}.',
      retryEvaluating: 'Evaluando tu jugada...',
      retryNoMistakes: 'No hay errores graves para practicar en esta partida.',
      evalChartTitle: 'Gráfico de ventaja',
      accuracyLabel: 'Precisión',
      keyMomentsTitle: 'Momentos clave',
      phasesTitle: 'Precisión por fase',
      phaseOpening: 'Apertura',
      phaseMiddle: 'Medio juego',
      phaseEnd: 'Final',
      timeChartTitle: 'Tiempo por jugada (s)',
      engineTitle: 'Motor de Análisis',
      importFileTitle: 'Cargar archivo (.pgn o .html de Chess.com)',
      dropZoneHint: 'Arrastra aquí un archivo <b>.pgn</b> o un <b>.html guardado de Chess.com</b>, o haz clic para seleccionar',
      loadDefaultHtmlGame: 'Restaurar partida del HTML guardado (Tataro_M vs HighestTourism)',
      pastePgnTitle: 'Pegar PGN o FEN',
      btnLoadAndAnalyze: 'Cargar y Analizar',
      sampleGamesTitle: 'Partidas de ejemplo',
      exportTitle: 'Exportar',
      btnCopyPgn: 'Copiar PGN anotado',
      btnDownloadPgn: 'Descargar .pgn',
      btnCopyFen: 'Copiar FEN',
      btnNextKey: 'Momento clave',
      statusReady: 'Listo para analizar',
      statusAnalyzing: 'Analizando jugada {cur} de {total}...',
      statusDone: 'Revisión completa • Prof. {depth}',
      startPosTitle: 'Posición inicial',
      startPosDesc: 'Pulsa "Analizar" o navega por las jugadas para ver evaluación, precisión y explicaciones tácticas.',
      variationTitle: 'Variante exploratoria',
      variationDesc: 'Estás explorando una variante fuera de la partida original. El motor sigue evaluando en vivo.',
      whiteTurn: 'Turno de Blancas',
      blackTurn: 'Turno de Negras',
      checkmateWhite: 'Jaque mate • Ganan Blancas (1-0)',
      checkmateBlack: 'Jaque mate • Ganan Negras (0-1)',
      stalemate: 'Tablas por ahogado (½-½)',
      copiedFen: 'FEN copiado al portapapeles',
      copiedPgn: 'PGN anotado copiado al portapapeles',
      loadedGameToast: 'Partida cargada correctamente',
      parseErrorToast: 'No se pudo interpretar el PGN/FEN o HTML',
      depthLabel: 'Prof.',
      nodesLabel: 'nodos',
      noKeyMoments: 'Sin errores ni momentos críticos destacados',
      freeBoardOpt: 'Tablero libre (Nueva partida)',
      savedHtmlOpt: 'Partida HTML guardada (Tataro_M)',
      flippedToastB: 'Tablero rotado: Negras abajo',
      flippedToastW: 'Tablero rotado: Blancas abajo',
      soundMutedToast: 'Sonido silenciado',
      soundUnmutedToast: 'Sonido activado',
      varDeletedToast: 'Variante eliminada',
      apiImportTitle: 'Importar desde Chess.com / Lichess',
      btnFetchGames: 'Buscar',
      apiUserPlaceholder: 'Usuario (ej. Hikaru)',
      apiSearching: 'Buscando partidas públicas...',
      apiNoGames: 'No se encontraron partidas recientes para ese usuario.',
      apiError: 'No se pudo consultar la API (revisa el usuario o conexión).',
      localHistoryTitle: 'Mis partidas guardadas (Local)',
      btnSaveGame: '💾 Guardar',
      gameSavedToast: 'Partida guardada en tu historial local',
      noMovesToSaveToast: 'No hay jugadas para guardar todavía',
      historyEmptyHint: 'Aún no hay partidas guardadas. Importa, analiza o pulsa «Guardar».',
      multiPgnLoaded: 'Se encontraron {count} partidas en el archivo:',
      btnClearHistory: 'Limpiar',
      historyCleared: 'Historial local borrado',
      localDataCleared: 'Preferencias e historial local eliminados',
      footerLocalBadge: '🔒 100% Local',
      footerPrivacySummary: 'Análisis en tu navegador • Sin servidores ni rastreo',
      footerPrivacyLink: 'Política de Privacidad',
      footerCreditsSummary: 'Basado en <b>Stockfish</b> (GPL-3.0), <b>Chess Analyzer Pro</b> (@imutkarsht), <b>github.com/topics/chess-analysis</b> y diseño visual inspirado en <b>Chess.com</b> (no afiliado).',
      footerCreditsLink: 'Créditos y Autores',
      legalTabPrivacy: 'Política de Privacidad',
      legalTabCredits: 'Créditos, Autores y Chess.com'
    },
    en: {
      appSubtitle: 'Game Analyzer',
      tabReview: 'Review',
      tabAnalysis: 'Analysis',
      tabImport: 'Load PGN',
      tabImportShort: 'Import',
      btnFreeBoard: 'Free Board',
      btnFlipBoardShort: 'Flip Board',
      btnFreeShort: 'Free',
      btnFlipShort: 'Flip',
      flipBoardOpt: 'Flip Board (Black at bottom)',
      settingsTitle: 'Board Settings',
      boardTheme: 'Board',
      pieceTheme: 'Pieces',
      showArrow: 'Best Move Arrow',
      showThreat: 'Threat Arrow',
      showBadges: 'Board Badges',
      showCoords: 'Coordinates',
      soundFx: 'Sound Effects',
      soundPack: 'Sound Pack',
      soundVolume: 'Volume',
      tierFast: 'Fast',
      tierStandard: 'Standard',
      tierDeep: 'Deep',
      btnAnalyze: 'Analyze',
      btnReanalyze: 'Re-analyze',
      btnStop: 'Stop',
      btnShowBest: 'Show Best Move',
      btnBackMainline: 'Back to Game',
      btnDeleteVar: 'Delete Variation',
      btnRetryMove: 'Retry Move',
      btnPracticeMistakes: 'Practice Mistakes',
      retryModeTitle: 'Retry Mode',
      btnCancelRetry: 'Exit',
      btnRevealBest: 'Show Solution',
      btnNextMistake: 'Next Mistake',
      retryPromptW: 'White to move — find a better move than {san}.',
      retryPromptB: 'Black to move — find a better move than {san}.',
      retryEvaluating: 'Evaluating your move...',
      retryNoMistakes: 'No mistakes found to practice in this game.',
      evalChartTitle: 'Advantage Graph',
      accuracyLabel: 'Accuracy',
      keyMomentsTitle: 'Key Moments',
      phasesTitle: 'Phase Accuracy',
      phaseOpening: 'Opening',
      phaseMiddle: 'Middlegame',
      phaseEnd: 'Endgame',
      timeChartTitle: 'Move Time (s)',
      engineTitle: 'Analysis Engine',
      importFileTitle: 'Load File (.pgn or Chess.com .html)',
      dropZoneHint: 'Drop a <b>.pgn</b> or <b>saved Chess.com .html</b> file here, or click to browse',
      loadDefaultHtmlGame: 'Restore Saved HTML Game (Tataro_M vs HighestTourism)',
      pastePgnTitle: 'Paste PGN or FEN',
      btnLoadAndAnalyze: 'Load & Analyze',
      sampleGamesTitle: 'Sample Games',
      exportTitle: 'Export',
      btnCopyPgn: 'Copy Annotated PGN',
      btnDownloadPgn: 'Download .pgn',
      btnCopyFen: 'Copy FEN',
      btnNextKey: 'Key Moment',
      statusReady: 'Ready to analyze',
      statusAnalyzing: 'Analyzing move {cur} of {total}...',
      statusDone: 'Review complete • Depth {depth}',
      startPosTitle: 'Starting Position',
      startPosDesc: 'Click "Analyze" or step through the moves to inspect evaluations, accuracy, and tactical insights.',
      variationTitle: 'Exploratory Variation',
      variationDesc: 'Exploring an alternative line outside the original game. Live engine analysis is active.',
      whiteTurn: 'White to move',
      blackTurn: 'Black to move',
      checkmateWhite: 'Checkmate • White wins (1-0)',
      checkmateBlack: 'Checkmate • Black wins (0-1)',
      stalemate: 'Stalemate Draw (½-½)',
      copiedFen: 'FEN copied to clipboard',
      copiedPgn: 'Annotated PGN copied to clipboard',
      loadedGameToast: 'Game loaded successfully',
      parseErrorToast: 'Could not parse PGN/FEN or HTML',
      depthLabel: 'Depth',
      nodesLabel: 'nodes',
      noKeyMoments: 'No major blunders or critical swings detected',
      freeBoardOpt: 'Free Board (New Game)',
      savedHtmlOpt: 'Saved HTML Game (Tataro_M)',
      flippedToastB: 'Board flipped: Black at bottom',
      flippedToastW: 'Board flipped: White at bottom',
      soundMutedToast: 'Sound muted',
      soundUnmutedToast: 'Sound enabled',
      varDeletedToast: 'Variation deleted',
      apiImportTitle: 'Import from Chess.com / Lichess',
      btnFetchGames: 'Fetch',
      apiUserPlaceholder: 'Username (e.g. Hikaru)',
      apiSearching: 'Fetching public games...',
      apiNoGames: 'No recent games found for this username.',
      apiError: 'Could not reach public API (check username or connection).',
      localHistoryTitle: 'Saved Games (Local)',
      btnSaveGame: '💾 Save',
      gameSavedToast: 'Game saved to local history',
      noMovesToSaveToast: 'No moves to save yet',
      historyEmptyHint: 'No saved games yet. Import, analyze, or click "Save".',
      multiPgnLoaded: 'Found {count} games in this file:',
      btnClearHistory: 'Clear',
      historyCleared: 'Local history cleared',
      localDataCleared: 'Local preferences and history cleared',
      footerLocalBadge: '🔒 100% Local',
      footerPrivacySummary: 'In-browser analysis • No servers or tracking',
      footerPrivacyLink: 'Privacy Policy',
      footerCreditsSummary: 'Built upon <b>Stockfish</b> (GPL-3.0), <b>Chess Analyzer Pro</b> (@imutkarsht), <b>github.com/topics/chess-analysis</b>, and visual design inspired by <b>Chess.com</b> (unaffiliated).',
      footerCreditsLink: 'Credits & Authors',
      legalTabPrivacy: 'Privacy Policy',
      legalTabCredits: 'Credits, Authors & Chess.com'
    }
  };

  class GameAnalyzerApp {
    constructor() {
      this.lang = 'es';
      this.activeTab = 'review';
      this.flipped = false;
      this.game = null;
      this.mainLine = [];
      this.mainLineSet = new Set();
      this.currentNode = null;
      this.reviewSummary = null;
      this.evalMap = {}; // ply -> engine result
      this.isReviewRunning = false;
      this.playTimer = null;
      this.playSpeedIdx = 0;
      this.liveDebounce = null;
      this.liveEvalResult = null;
      this.showingBestPreview = false;
      this.retryState = null;
      this.lastUsedDepth = null;
      this.evalHoverX = null;

      this.engine = new global.ChessEngine.EngineClient({
        onEngineChange: (info) => this._updateEnginePill(info)
      });
      this.boardUI = new global.ChessBoardUI.ChessBoardUI(
        document.getElementById('boardMount'),
        {
          onMovePlayed: (uci) => this.handleBoardUserMove(uci),
          onWheelStep: (dir) => {
            this.stopAutoPlay();
            if (dir > 0) this.goNext();
            else this.goPrev();
          }
        }
      );

      this._cacheDom();
      this._loadPrefs();
      this._bindEvents();
      this._renderSampleGames();
      this._renderHistoryList();
      this._renderQuickGameSelect('opera-game');
      this._updateEnginePill({ mode: 'booting', name: 'Iniciando Stockfish...' });
      this.applyLanguage(this.lang);

      // Load iconic default game starting at ply 0 and kick off review!
      this.loadGame(global.DefaultGames.buildDefaultGame(), true, false);
    }

    _cacheDom() {
      this.dom = {
        navBtns: document.querySelectorAll('[data-nav-tab]'),
        tabBtns: document.querySelectorAll('.sidebar-tab-btn'),
        langBtns: document.querySelectorAll('.lang-opt'),
        panelReview: document.getElementById('panelReview'),
        panelAnalysis: document.getElementById('panelAnalysis'),
        panelImport: document.getElementById('panelImport'),

        evalBar: document.getElementById('evalBar'),
        evalBarFill: document.getElementById('evalBarFill'),
        evalLabelTop: document.getElementById('evalLabelTop'),
        evalLabelBottom: document.getElementById('evalLabelBottom'),

        topAvatar: document.getElementById('topAvatar'),
        topName: document.getElementById('topName'),
        topRating: document.getElementById('topRating'),
        topFlag: document.getElementById('topFlag'),
        topCaptured: document.getElementById('topCaptured'),
        topClock: document.getElementById('topClock'),

        bottomAvatar: document.getElementById('bottomAvatar'),
        bottomName: document.getElementById('bottomName'),
        bottomRating: document.getElementById('bottomRating'),
        bottomFlag: document.getElementById('bottomFlag'),
        bottomCaptured: document.getElementById('bottomCaptured'),
        bottomClock: document.getElementById('bottomClock'),

        settingsPopover: document.getElementById('settingsPopover'),
        btnSettings: document.getElementById('btnSettings'),
        btnFlipBoard: document.getElementById('btnFlipBoard'),
        btnNavFlip: document.getElementById('btnNavFlip'),
        btnQuickFlip: document.getElementById('btnQuickFlip'),
        btnFreeBoard: document.getElementById('btnFreeBoard'),
        btnQuickFreeBoard: document.getElementById('btnQuickFreeBoard'),
        selQuickGame: document.getElementById('selQuickGame'),
        btnToggleBestArrow: document.getElementById('btnToggleBestArrow'),
        btnToggleSound: document.getElementById('btnToggleSound'),
        btnCopyFen: document.getElementById('btnCopyFen'),

        selBoardTheme: document.getElementById('selBoardTheme'),
        selPieceTheme: document.getElementById('selPieceTheme'),
        chkFlipBoard: document.getElementById('chkFlipBoard'),
        chkShowArrow: document.getElementById('chkShowArrow'),
        chkShowThreat: document.getElementById('chkShowThreat'),
        chkShowBadges: document.getElementById('chkShowBadges'),
        chkShowCoords: document.getElementById('chkShowCoords'),
        chkSoundFx: document.getElementById('chkSoundFx'),
        selSoundPack: document.getElementById('selSoundPack'),
        rngSoundVolume: document.getElementById('rngSoundVolume'),

        reviewStatusText: document.getElementById('reviewStatusText'),
        engineBadgePill: document.getElementById('engineBadgePill'),
        reviewProgressFill: document.getElementById('reviewProgressFill'),
        selReviewDepth: document.getElementById('selReviewDepth'),
        btnRunReview: document.getElementById('btnRunReview'),

        retryBanner: document.getElementById('retryBanner'),
        retryPromptText: document.getElementById('retryPromptText'),
        btnCancelRetry: document.getElementById('btnCancelRetry'),
        btnRevealRetry: document.getElementById('btnRevealRetry'),
        btnNextMistakeRetry: document.getElementById('btnNextMistakeRetry'),

        coachIcon: document.getElementById('coachIcon'),
        coachTitle: document.getElementById('coachTitle'),
        coachMoveMeta: document.getElementById('coachMoveMeta'),
        coachText: document.getElementById('coachText'),
        coachBestBox: document.getElementById('coachBestBox'),
        coachBestTitle: document.getElementById('coachBestTitle'),
        coachBestLine: document.getElementById('coachBestLine'),
        coachActions: document.getElementById('coachActions'),
        btnRetryMove: document.getElementById('btnRetryMove'),
        btnShowBestMove: document.getElementById('btnShowBestMove'),
        btnBackMainline: document.getElementById('btnBackMainline'),

        evalGraphSvg: document.getElementById('evalGraphSvg'),
        evalGraphTooltip: document.getElementById('evalGraphTooltip'),
        openingLabelShort: document.getElementById('openingLabelShort'),
        accWhiteName: document.getElementById('accWhiteName'),
        accWhiteVal: document.getElementById('accWhiteVal'),
        accWhiteElo: document.getElementById('accWhiteElo'),
        accWhiteAcpl: document.getElementById('accWhiteAcpl'),
        accBlackName: document.getElementById('accBlackName'),
        accBlackVal: document.getElementById('accBlackVal'),
        accBlackElo: document.getElementById('accBlackElo'),
        accBlackAcpl: document.getElementById('accBlackAcpl'),

        keyMomentsCard: document.getElementById('keyMomentsCard'),
        keyMomentsList: document.getElementById('keyMomentsList'),
        phasesCard: document.getElementById('phasesCard'),
        phOpeningW: document.getElementById('phOpeningW'),
        phOpeningB: document.getElementById('phOpeningB'),
        phMiddleW: document.getElementById('phMiddleW'),
        phMiddleB: document.getElementById('phMiddleB'),
        phEndW: document.getElementById('phEndW'),
        phEndB: document.getElementById('phEndB'),
        tallyCard: document.getElementById('tallyCard'),
        timeChartCard: document.getElementById('timeChartCard'),
        timeGraphSvg: document.getElementById('timeGraphSvg'),
        timeStatsSummary: document.getElementById('timeStatsSummary'),

        chkEngineLive: document.getElementById('chkEngineLive'),
        selLiveMultiPv: document.getElementById('selLiveMultiPv'),
        engineDepthLabel: document.getElementById('engineDepthLabel'),
        pvLinesList: document.getElementById('pvLinesList'),
        openingBannerText: document.getElementById('openingBannerText'),
        btnDeleteVariation: document.getElementById('btnDeleteVariation'),
        btnExitVariation: document.getElementById('btnExitVariation'),
        moveListContainer: document.getElementById('moveListContainer'),

        selApiPlatform: document.getElementById('selApiPlatform'),
        inpApiUsername: document.getElementById('inpApiUsername'),
        btnFetchApiGames: document.getElementById('btnFetchApiGames'),
        apiGamesStatus: document.getElementById('apiGamesStatus'),
        apiGamesList: document.getElementById('apiGamesList'),
        historyCard: document.getElementById('historyCard'),
        historyEmptyHint: document.getElementById('historyEmptyHint'),
        historyGamesList: document.getElementById('historyGamesList'),
        btnSaveCurrentGame: document.getElementById('btnSaveCurrentGame'),
        btnClearHistory: document.getElementById('btnClearHistory'),

        dropZone: document.getElementById('dropZone'),
        fileInput: document.getElementById('fileInput'),
        multiPgnBox: document.getElementById('multiPgnBox'),
        multiPgnTitle: document.getElementById('multiPgnTitle'),
        multiPgnList: document.getElementById('multiPgnList'),
        btnLoadFolderHtml: document.getElementById('btnLoadFolderHtml'),
        pgnInput: document.getElementById('pgnInput'),
        btnLoadPgnText: document.getElementById('btnLoadPgnText'),
        sampleGamesList: document.getElementById('sampleGamesList'),
        btnCopyAnnotatedPgn: document.getElementById('btnCopyAnnotatedPgn'),
        btnDownloadPgn: document.getElementById('btnDownloadPgn'),
        btnCopyFen2: document.getElementById('btnCopyFen2'),

        btnOpenPrivacy: document.getElementById('btnOpenPrivacy'),
        btnOpenCredits: document.getElementById('btnOpenCredits'),
        legalModal: document.getElementById('legalModal'),
        tabLegalPrivacy: document.getElementById('tabLegalPrivacy'),
        tabLegalCredits: document.getElementById('tabLegalCredits'),
        btnCloseLegalModal: document.getElementById('btnCloseLegalModal'),
        legalModalBody: document.getElementById('legalModalBody'),

        btnFirstMove: document.getElementById('btnFirstMove'),
        btnPrevMove: document.getElementById('btnPrevMove'),
        btnPlayPause: document.getElementById('btnPlayPause'),
        iconPlayPause: document.getElementById('iconPlayPause'),
        btnNextMove: document.getElementById('btnNextMove'),
        btnLastMove: document.getElementById('btnLastMove'),
        btnNextKeyMoment: document.getElementById('btnNextKeyMoment'),
        btnPracticeMistakes: document.getElementById('btnPracticeMistakes'),
        btnPlaySpeed: document.getElementById('btnPlaySpeed'),
        moveCounterText: document.getElementById('moveCounterText'),
        toastMsg: document.getElementById('toastMsg')
      };
    }

    _loadPrefs() {
      let prefs = {};
      try {
        prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {};
      } catch (e) { prefs = {}; }

      if (prefs.lang === 'es' || prefs.lang === 'en') this.lang = prefs.lang;
      if (prefs.boardTheme) {
        this.dom.selBoardTheme.value = prefs.boardTheme;
        this.boardUI.setBoardTheme(prefs.boardTheme);
      }
      if (prefs.pieceTheme) {
        this.dom.selPieceTheme.value = prefs.pieceTheme;
        this.boardUI.setPieceTheme(prefs.pieceTheme);
      }
      if (typeof prefs.showArrow === 'boolean') {
        this.dom.chkShowArrow.checked = prefs.showArrow;
        this.boardUI.setShowBestArrow(prefs.showArrow);
      }
      if (typeof prefs.showThreat === 'boolean') {
        this.dom.chkShowThreat.checked = prefs.showThreat;
        this.boardUI.setShowThreatArrow(prefs.showThreat);
      }
      if (typeof prefs.showBadges === 'boolean') {
        this.dom.chkShowBadges.checked = prefs.showBadges;
        this.boardUI.setShowBadges(prefs.showBadges);
      }
      if (typeof prefs.showCoords === 'boolean') {
        this.dom.chkShowCoords.checked = prefs.showCoords;
        this.boardUI.setShowCoords(prefs.showCoords);
      }
      if (typeof prefs.soundEnabled === 'boolean') {
        this.dom.chkSoundFx.checked = prefs.soundEnabled;
        this.boardUI.sound.enabled = prefs.soundEnabled;
        this.dom.btnToggleSound.style.opacity = prefs.soundEnabled ? '1' : '0.45';
      }
      if (prefs.soundPack) {
        this.dom.selSoundPack.value = prefs.soundPack;
        this.boardUI.sound.setPack(prefs.soundPack);
      }
      if (typeof prefs.soundVolume === 'number') {
        const pct = Math.max(0, Math.min(100, prefs.soundVolume));
        this.dom.rngSoundVolume.value = String(pct);
        this.boardUI.sound.setVolume(pct / 100);
      }
      if (prefs.reviewDepth) {
        this.dom.selReviewDepth.value = prefs.reviewDepth;
      }
      if (prefs.liveMultiPv && this.dom.selLiveMultiPv) {
        this.dom.selLiveMultiPv.value = String(prefs.liveMultiPv);
      }
    }

    _savePrefs() {
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify({
          lang: this.lang,
          boardTheme: this.dom.selBoardTheme.value,
          pieceTheme: this.dom.selPieceTheme.value,
          showArrow: this.dom.chkShowArrow.checked,
          showThreat: this.dom.chkShowThreat.checked,
          showBadges: this.dom.chkShowBadges.checked,
          showCoords: this.dom.chkShowCoords.checked,
          soundEnabled: this.dom.chkSoundFx.checked,
          soundPack: this.dom.selSoundPack.value,
          soundVolume: Number(this.dom.rngSoundVolume.value),
          reviewDepth: this.dom.selReviewDepth.value,
          liveMultiPv: Number(this.dom.selLiveMultiPv ? this.dom.selLiveMultiPv.value : 3)
        }));
      } catch (e) {}
    }

    _syncFlipButtons() {
      this.dom.btnFlipBoard.classList.toggle('active', this.flipped);
      this.dom.btnNavFlip.classList.toggle('active', this.flipped);
      this.dom.btnQuickFlip.classList.toggle('active', this.flipped);
      this.dom.chkFlipBoard.checked = this.flipped;
    }

    _renderQuickGameSelect(activeId) {
      const sel = this.dom.selQuickGame;
      if (!sel) return;
      const cur = activeId || sel.value || 'opera-game';
      sel.innerHTML = '';
      for (const s of global.DefaultGames.SAMPLE_PGNS) {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = s.label;
        sel.appendChild(opt);
      }
      const freeOpt = document.createElement('option');
      freeOpt.value = 'free-board';
      freeOpt.textContent = this.t('freeBoardOpt');
      sel.appendChild(freeOpt);

      const savedOpt = document.createElement('option');
      savedOpt.value = 'saved-html-game';
      savedOpt.textContent = this.t('savedHtmlOpt');
      sel.appendChild(savedOpt);

      if (cur && Array.from(sel.options).some((o) => o.value === cur)) {
        sel.value = cur;
      }
    }

    _loadSelectedQuickGame(id) {
      if (id === 'free-board') {
        this.loadGame(global.DefaultGames.buildFreeBoardGame(), false, false);
        this.switchTab('analysis');
        this.showToast(this.t('freeBoardOpt'));
      } else if (id === 'saved-html-game') {
        this.loadGame(global.DefaultGames.buildSavedHtmlGame(), true, false);
        this.switchTab('review');
        this.showToast(this.t('loadedGameToast'));
      } else {
        const sample = global.DefaultGames.SAMPLE_PGNS.find((s) => s.id === id);
        if (sample) {
          this.loadGame(parsePgn(sample.pgn), true, false);
          this.switchTab('review');
          this.showToast(this.t('loadedGameToast'));
        }
      }
      this._renderQuickGameSelect(id);
    }

    _bindEvents() {
      // Tabs
      this.dom.navBtns.forEach((b) => {
        b.addEventListener('click', () => this.switchTab(b.getAttribute('data-nav-tab')));
      });
      this.dom.tabBtns.forEach((b) => {
        b.addEventListener('click', () => this.switchTab(b.getAttribute('data-tab')));
      });

      // Language
      this.dom.langBtns.forEach((b) => {
        b.addEventListener('click', () => {
          this.applyLanguage(b.getAttribute('data-lang'));
          this._savePrefs();
        });
      });

      // Quick Game / Free Board / Flip controls
      this.dom.selQuickGame.addEventListener('change', (e) => {
        this._loadSelectedQuickGame(e.target.value);
      });
      const startFreeBoard = () => this._loadSelectedQuickGame('free-board');
      this.dom.btnFreeBoard.addEventListener('click', startFreeBoard);
      this.dom.btnQuickFreeBoard.addEventListener('click', startFreeBoard);

      this.dom.btnFlipBoard.addEventListener('click', () => this.toggleFlip(true));
      this.dom.btnNavFlip.addEventListener('click', () => this.toggleFlip(true));
      this.dom.btnQuickFlip.addEventListener('click', () => this.toggleFlip(true));
      this.dom.chkFlipBoard.addEventListener('change', () => this.toggleFlip(false));

      this.dom.btnSettings.addEventListener('click', (e) => {
        e.stopPropagation();
        this.dom.settingsPopover.classList.toggle('hidden');
      });
      document.addEventListener('click', (e) => {
        if (!this.dom.settingsPopover.contains(e.target) && e.target !== this.dom.btnSettings) {
          this.dom.settingsPopover.classList.add('hidden');
        }
      });

      this.dom.selBoardTheme.addEventListener('change', (e) => {
        this.boardUI.setBoardTheme(e.target.value);
        this._savePrefs();
      });
      this.dom.selPieceTheme.addEventListener('change', (e) => {
        this.boardUI.setPieceTheme(e.target.value);
        this._savePrefs();
      });
      this.dom.chkShowArrow.addEventListener('change', (e) => {
        this.boardUI.setShowBestArrow(e.target.checked);
        this._savePrefs();
      });
      this.dom.chkShowThreat.addEventListener('change', (e) => {
        this.boardUI.setShowThreatArrow(e.target.checked);
        this._savePrefs();
      });
      this.dom.chkShowBadges.addEventListener('change', (e) => {
        this.boardUI.setShowBadges(e.target.checked);
        this._savePrefs();
      });
      this.dom.chkShowCoords.addEventListener('change', (e) => {
        this.boardUI.setShowCoords(e.target.checked);
        this._savePrefs();
      });
      this.dom.chkSoundFx.addEventListener('change', (e) => {
        this.boardUI.sound.enabled = e.target.checked;
        this.dom.btnToggleSound.style.opacity = this.boardUI.sound.enabled ? '1' : '0.45';
        if (this.boardUI.sound.enabled) this.boardUI.sound.play('move');
        this._savePrefs();
      });
      this.dom.selSoundPack.addEventListener('change', (e) => {
        this.boardUI.sound.setPack(e.target.value);
        this.boardUI.sound.play('move');
        this._savePrefs();
      });
      this.dom.rngSoundVolume.addEventListener('input', (e) => {
        this.boardUI.sound.setVolume(Number(e.target.value) / 100);
        this._savePrefs();
      });
      this.dom.rngSoundVolume.addEventListener('change', () => {
        this.boardUI.sound.play('move');
      });
      this.dom.selReviewDepth.addEventListener('change', () => this._savePrefs());

      const toggleSoundMute = (withToast) => {
        this.dom.chkSoundFx.checked = !this.dom.chkSoundFx.checked;
        this.boardUI.sound.enabled = this.dom.chkSoundFx.checked;
        this.dom.btnToggleSound.style.opacity = this.boardUI.sound.enabled ? '1' : '0.45';
        if (this.boardUI.sound.enabled) this.boardUI.sound.play('move');
        this._savePrefs();
        if (withToast) this.showToast(this.t(this.boardUI.sound.enabled ? 'soundUnmutedToast' : 'soundMutedToast'));
      };
      this.dom.btnToggleSound.addEventListener('click', () => toggleSoundMute(false));
      this.dom.btnToggleBestArrow.addEventListener('click', () => {
        this.dom.chkShowArrow.checked = !this.dom.chkShowArrow.checked;
        this.boardUI.setShowBestArrow(this.dom.chkShowArrow.checked);
        this._savePrefs();
      });

      const copyCurrentFen = () => {
        if (!this.currentNode) return;
        this._copyText(this.currentNode.fen, this.t('copiedFen'));
      };
      this.dom.btnCopyFen.addEventListener('click', copyCurrentFen);
      this.dom.btnCopyFen2.addEventListener('click', copyCurrentFen);

      // Review run / stop
      this.dom.btnRunReview.addEventListener('click', () => {
        if (this.isReviewRunning) this.stopReview();
        else this.runFullReview();
      });

      // Live engine switch & Multi-PV
      this.dom.chkEngineLive.addEventListener('change', () => {
        if (this.dom.chkEngineLive.checked) this._triggerLiveAnalysis();
        else {
          this.engine.stop();
          this.dom.engineDepthLabel.textContent = '--';
        }
      });
      this.dom.selLiveMultiPv.addEventListener('change', () => {
        this._savePrefs();
        if (this.dom.chkEngineLive.checked) this._triggerLiveAnalysis();
      });

      // Public API import (Chess.com / Lichess) & Local History
      this.dom.btnFetchApiGames.addEventListener('click', () => this.fetchApiGames());
      this.dom.inpApiUsername.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); this.fetchApiGames(); }
      });
      this.dom.btnSaveCurrentGame.addEventListener('click', () => this._saveToHistory(true));
      this.dom.btnClearHistory.addEventListener('click', () => this._clearHistory());

      // Privacy Policy & Credits Modal
      this.dom.btnOpenPrivacy.addEventListener('click', () => this.openLegalModal('privacy'));
      this.dom.btnOpenCredits.addEventListener('click', () => this.openLegalModal('credits'));
      this.dom.tabLegalPrivacy.addEventListener('click', () => this.openLegalModal('privacy'));
      this.dom.tabLegalCredits.addEventListener('click', () => this.openLegalModal('credits'));
      this.dom.btnCloseLegalModal.addEventListener('click', () => this.closeLegalModal());
      this.dom.legalModal.addEventListener('click', (e) => {
        if (e.target === this.dom.legalModal) this.closeLegalModal();
      });

      // Coach & Retry actions
      this.dom.btnShowBestMove.addEventListener('click', () => this.playBestMovePreview());
      this.dom.btnRetryMove.addEventListener('click', () => {
        if (this.currentNode) this.startRetryForNode(this.currentNode);
      });
      this.dom.btnPracticeMistakes.addEventListener('click', () => this.startPracticeMistakes());
      this.dom.btnCancelRetry.addEventListener('click', () => this.exitRetryMode());
      this.dom.btnRevealRetry.addEventListener('click', () => this.revealRetrySolution());
      this.dom.btnNextMistakeRetry.addEventListener('click', () => this.jumpNextRetryMistake());
      this.dom.btnBackMainline.addEventListener('click', () => this.exitVariation());
      this.dom.btnExitVariation.addEventListener('click', () => this.exitVariation());
      this.dom.btnDeleteVariation.addEventListener('click', () => this.deleteCurrentVariation());

      // Transport controls
      this.dom.btnFirstMove.addEventListener('click', () => { this.stopAutoPlay(); this.goFirst(); });
      this.dom.btnPrevMove.addEventListener('click', () => { this.stopAutoPlay(); this.goPrev(); });
      this.dom.btnNextMove.addEventListener('click', () => { this.stopAutoPlay(); this.goNext(); });
      this.dom.btnLastMove.addEventListener('click', () => { this.stopAutoPlay(); this.goLast(); });
      this.dom.btnPlayPause.addEventListener('click', () => this.toggleAutoPlay());
      this.dom.btnNextKeyMoment.addEventListener('click', () => { this.stopAutoPlay(); this.jumpNextKeyMoment(); });
      this.dom.btnPlaySpeed.addEventListener('click', () => this.cyclePlaySpeed());

      // Keyboard navigation
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !this.dom.legalModal.classList.contains('hidden')) {
          this.closeLegalModal();
          return;
        }
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'textarea' || tag === 'input' || tag === 'select') return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.stopAutoPlay(); this.goPrev(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); this.stopAutoPlay(); this.goNext(); }
        else if (e.key === 'Home' || e.key === 'ArrowUp') { e.preventDefault(); this.stopAutoPlay(); this.goFirst(); }
        else if (e.key === 'End' || e.key === 'ArrowDown') { e.preventDefault(); this.stopAutoPlay(); this.goLast(); }
        else if (e.key === ' ') { e.preventDefault(); this.toggleAutoPlay(); }
        else if (e.key === 'f' || e.key === 'F' || e.key === 'x' || e.key === 'X') { e.preventDefault(); this.toggleFlip(true); }
        else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); toggleSoundMute(true); }
        else if (e.key === 'b' || e.key === 'B') {
          e.preventDefault();
          this.dom.chkShowArrow.checked = !this.dom.chkShowArrow.checked;
          this.boardUI.setShowBestArrow(this.dom.chkShowArrow.checked);
          this._savePrefs();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          if (this.currentNode && this.currentNode.analysis && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(this.currentNode.analysis.cls)) {
            this.startRetryForNode(this.currentNode);
          } else {
            this.startPracticeMistakes();
          }
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          if (this.currentNode && !this.mainLineSet.has(this.currentNode)) {
            e.preventDefault();
            this.deleteCurrentVariation();
          }
        }
      });

      // Import / Export
      this.dom.btnLoadFolderHtml.addEventListener('click', () => {
        this._loadSelectedQuickGame('saved-html-game');
      });

      this.dom.dropZone.addEventListener('click', () => this.dom.fileInput.click());
      this.dom.fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          this._handleFileUpload(e.target.files[0]);
          e.target.value = '';
        }
      });

      ['dragover', 'dragenter'].forEach((evt) => {
        this.dom.dropZone.addEventListener(evt, (e) => {
          e.preventDefault();
          this.dom.dropZone.classList.add('drag-over');
        });
      });
      ['dragleave', 'drop'].forEach((evt) => {
        this.dom.dropZone.addEventListener(evt, (e) => {
          e.preventDefault();
          this.dom.dropZone.classList.remove('drag-over');
        });
      });
      this.dom.dropZone.addEventListener('drop', (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) this._handleFileUpload(f);
      });

      this.dom.btnLoadPgnText.addEventListener('click', () => {
        const txt = this.dom.pgnInput.value.trim();
        if (!txt) return;
        this._importRawText(txt);
      });

      this.dom.btnCopyAnnotatedPgn.addEventListener('click', () => {
        if (!this.game) return;
        const pgn = exportAnnotatedPgn(this.game);
        this._copyText(pgn, this.t('copiedPgn'));
      });

      this.dom.btnDownloadPgn.addEventListener('click', () => {
        if (!this.game) return;
        const pgn = exportAnnotatedPgn(this.game);
        const blob = new Blob([pgn], { type: 'application/x-chess-pgn' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.game.white}_vs_${this.game.black}.pgn`.replace(/[^a-z0-9_.-]+/gi, '_');
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });

      // Interactive charts click/scrub
      const scrubGraph = (svgEl, e, maxIndex, onPick) => {
        const rect = svgEl.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const idx = Math.round(ratio * maxIndex);
        onPick(idx);
      };
      this.dom.evalGraphSvg.addEventListener('click', (e) => {
        if (!this.mainLine.length) return;
        scrubGraph(this.dom.evalGraphSvg, e, this.mainLine.length, (idx) => {
          const target = idx === 0 ? this.game.root : this.mainLine[idx - 1];
          if (target) this.selectNode(target, true);
        });
      });
      this.dom.evalGraphSvg.addEventListener('mousemove', (e) => {
        if (!this.reviewSummary || !this.reviewSummary.evalSeries || this.reviewSummary.evalSeries.length < 2) return;
        const rect = this.dom.evalGraphSvg.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const idx = Math.round(ratio * (this.reviewSummary.evalSeries.length - 1));
        const pt = this.reviewSummary.evalSeries[idx];
        if (!pt) return;
        this.evalHoverX = ((idx / (this.reviewSummary.evalSeries.length - 1)) * 400).toFixed(1);
        const hoverLine = this.dom.evalGraphSvg.querySelector('#evalGraphHoverLine');
        if (hoverLine) {
          hoverLine.setAttribute('x1', this.evalHoverX);
          hoverLine.setAttribute('x2', this.evalHoverX);
          hoverLine.setAttribute('opacity', '0.55');
        }
        const evTxt = formatEvalText(pt.cp, pt.mateIn);
        if (pt.ply === 0) {
          this.dom.evalGraphTooltip.textContent = `${this.t('startPosTitle')} • ${evTxt}`;
        } else {
          const moveNo = Math.ceil(pt.ply / 2);
          const dots = pt.ply % 2 === 1 ? '.' : '...';
          const clsObj = pt.cls ? CLASSIFICATIONS[pt.cls] : null;
          const clsName = clsObj ? (this.lang === 'es' ? clsObj.labelEs : clsObj.labelEn) : '';
          this.dom.evalGraphTooltip.textContent = `${moveNo}${dots} ${pt.san} • ${evTxt}${clsName ? ' • ' + clsName : ''}`;
        }
        this.dom.evalGraphTooltip.classList.remove('hidden');
      });
      this.dom.evalGraphSvg.addEventListener('mouseleave', () => {
        this.evalHoverX = null;
        const hoverLine = this.dom.evalGraphSvg.querySelector('#evalGraphHoverLine');
        if (hoverLine) hoverLine.setAttribute('opacity', '0');
        this.dom.evalGraphTooltip.classList.add('hidden');
      });
      this.dom.timeGraphSvg.addEventListener('click', (e) => {
        if (!this.mainLine.length) return;
        scrubGraph(this.dom.timeGraphSvg, e, this.mainLine.length - 1, (idx) => {
          const target = this.mainLine[idx];
          if (target) this.selectNode(target, true);
        });
      });
    }

    _handleFileUpload(file) {
      const reader = new FileReader();
      reader.onload = () => {
        const content = String(reader.result || '');
        this._importRawText(content);
      };
      reader.readAsText(file);
    }

    _importRawText(rawTxt) {
      try {
        const txt = String(rawTxt || '').replace(/^\uFEFF/, '').trim();
        let parsed = null;
        if (this.dom.multiPgnBox) this.dom.multiPgnBox.classList.add('hidden');

        if (/<html\b|<!doctype\s+html|<body\b|<wc-simple-move-list|data-node=|data-ply=/i.test(txt)) {
          parsed = parseChessComHtml(txt);
        } else if (/^([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s+[wb]\s+/.test(txt)) {
          // Direct FEN position
          const b = new ChessBoard(txt);
          parsed = {
            headers: { FEN: b.getFen(), SetUp: '1', White: 'Blancas', Black: 'Negras', Result: '*' },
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
            startFen: b.getFen(),
            root: { id: 'root', ply: 0, san: null, uci: null, fen: b.getFen(), turn: b.turn, parent: null, children: [], comment: '' }
          };
        } else {
          const chunks = splitPgnGames(txt);
          if (chunks.length > 1) {
            const validGames = [];
            for (let i = 0; i < chunks.length; i++) {
              try {
                const g = parsePgn(chunks[i]);
                if (g && getMainLineNodes(g.root).length > 0) {
                  validGames.push({ game: g, raw: chunks[i] });
                }
              } catch (e) {}
            }
            if (validGames.length > 0) {
              parsed = validGames[0].game;
              if (validGames.length > 1 && this.dom.multiPgnBox && this.dom.multiPgnList) {
                this.dom.multiPgnTitle.textContent = this.t('multiPgnLoaded', { count: validGames.length });
                this.dom.multiPgnList.innerHTML = '';
                for (const item of validGames) {
                  const g = item.game;
                  const label = `${g.white || 'White'} vs ${g.black || 'Black'}`;
                  const meta = `${g.result || '*'} • ${getMainLineNodes(g.root).length}p`;
                  const btn = this._createListBtn(label, meta, 'var(--brand-green)', () => {
                    const reloaded = parsePgn(item.raw);
                    this.loadGame(reloaded, true, false);
                    this._saveToHistory(false);
                    this.switchTab('review');
                    this.showToast(this.t('loadedGameToast'));
                  });
                  this.dom.multiPgnList.appendChild(btn);
                }
                this.dom.multiPgnBox.classList.remove('hidden');
              }
            } else {
              parsed = parsePgn(txt);
            }
          } else {
            parsed = parsePgn(txt);
          }
        }
        const nodes = parsed ? getMainLineNodes(parsed.root) : [];
        if (!parsed || (nodes.length === 0 && parsed.startFen === START_FEN && !txt.includes('FEN'))) {
          this.showToast(this.t('parseErrorToast'));
          return;
        }
        this.loadGame(parsed, true, nodes.length === 0);
        if (nodes.length > 0) this._saveToHistory(false);
        this.switchTab(nodes.length > 0 ? 'review' : 'analysis');
        this.showToast(this.t('loadedGameToast'));
      } catch (err) {
        console.error(err);
        this.showToast(this.t('parseErrorToast'));
      }
    }

    _createListBtn(leftText, rightText, rightColor, onClick) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sample-btn';
      const s1 = document.createElement('span');
      s1.textContent = leftText;
      const s2 = document.createElement('span');
      s2.textContent = rightText;
      if (rightColor) s2.style.color = rightColor;
      btn.append(s1, s2);
      btn.addEventListener('click', onClick);
      return btn;
    }

    _renderSampleGames() {
      this.dom.sampleGamesList.innerHTML = '';
      for (const sample of global.DefaultGames.SAMPLE_PGNS) {
        const btn = this._createListBtn(sample.label, '→', '', () => {
          const parsed = parsePgn(sample.pgn);
          this.loadGame(parsed, true, false);
          this._renderQuickGameSelect(sample.id);
          this.switchTab('review');
          this.showToast(this.t('loadedGameToast'));
        });
        this.dom.sampleGamesList.appendChild(btn);
      }
    }

    t(key, vars) {
      const dict = I18N[this.lang] || I18N.es;
      let str = dict[key] || key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(`{${k}}`, String(v));
        }
      }
      return str;
    }

    applyLanguage(lang) {
      this.lang = lang;
      document.documentElement.lang = lang;
      this.dom.langBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-lang') === lang));
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        const val = this.t(key);
        if (val.includes('<b>')) el.innerHTML = val;
        else el.textContent = val;
      });
      if (this.dom.inpApiUsername) {
        this.dom.inpApiUsername.placeholder = this.t('apiUserPlaceholder');
      }
      this._renderQuickGameSelect();
      this._updateReviewStatusBanner();
      this._renderTallyTable();
      this._renderCoachCard();
      this._renderKeyMoments();
      if (this.dom.legalModal && !this.dom.legalModal.classList.contains('hidden')) {
        this._renderLegalModal(this.legalTab || 'privacy');
      }
    }

    switchTab(tab) {
      this.activeTab = tab;
      this.dom.tabBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
      this.dom.navBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-nav-tab') === tab));
      this.dom.panelReview.classList.toggle('hidden', tab !== 'review');
      this.dom.panelAnalysis.classList.toggle('hidden', tab !== 'analysis');
      this.dom.panelImport.classList.toggle('hidden', tab !== 'import');
    }

    loadGame(game, autoAnalyze, startAtLastMove) {
      this.stopAutoPlay();
      this.stopReview();
      this.engine.restart();

      this.game = game;
      this.mainLine = getMainLineNodes(game.root);
      this.mainLineSet = new Set(this.mainLine);
      this.mainLineSet.add(game.root);
      this.reviewSummary = null;
      this.evalMap = {};
      this.liveEvalResult = null;
      this.showingBestPreview = false;
      this.retryState = null;
      this.lastUsedDepth = null;
      this.dom.retryBanner.classList.add('hidden');
      this.dom.btnPracticeMistakes.classList.add('hidden');

      // Detect opening quickly from ECO book if not tagged
      if (!this.game.opening || this.game.opening === '?') {
        const b = new ChessBoard(this.game.startFen);
        for (let i = 0; i < Math.min(28, this.mainLine.length); i++) {
          b.makeMove(this.mainLine[i].uci);
          const hit = lookupOpening(b);
          if (hit) {
            this.game.opening = hit.name;
            this.game.eco = hit.eco;
          }
        }
      }

      const initialNode = (startAtLastMove && this.mainLine.length > 0)
        ? this.mainLine[this.mainLine.length - 1]
        : game.root;

      this.dom.accWhiteName.textContent = this.game.white || 'White';
      this.dom.accBlackName.textContent = this.game.black || 'Black';
      this.dom.accWhiteVal.textContent = '--';
      this.dom.accBlackVal.textContent = '--';
      this.dom.accWhiteElo.textContent = this.game.whiteElo ? `ELO ${this.game.whiteElo}` : 'Est. --';
      this.dom.accBlackElo.textContent = this.game.blackElo ? `ELO ${this.game.blackElo}` : 'Est. --';
      this.dom.accWhiteAcpl.textContent = 'ACPL --';
      this.dom.accBlackAcpl.textContent = 'ACPL --';
      this.dom.keyMomentsCard.classList.add('hidden');
      this.dom.phasesCard.classList.add('hidden');
      this._syncFlipButtons();

      this._updateOpeningBanner();
      this._renderMoveList();
      this._renderTallyTable();
      this._renderEvalGraph();
      this._renderTimeChart();
      this.selectNode(initialNode, false);

      if (autoAnalyze && this.mainLine.length > 0) {
        this.runFullReview();
      } else {
        this._triggerLiveAnalysis();
      }
    }

    _updateEnginePill(info) {
      if (!this.dom || !this.dom.engineBadgePill) return;
      const isSf = info.mode !== 'local' && info.mode !== 'booting';
      this.dom.engineBadgePill.textContent = info.threads && isSf ? `${info.name} • ${info.threads}x` : info.name;
      this.dom.engineBadgePill.classList.toggle('sf-active', isSf);
      if (info.reason) {
        this.dom.engineBadgePill.title = `Stockfish fallback (${info.reason})`;
      } else if (isSf) {
        this.dom.engineBadgePill.title = `${info.name} (${info.threads || 1} workers)`;
      } else {
        this.dom.engineBadgePill.title = info.name;
      }
    }

    runFullReview() {
      if (!this.game || this.mainLine.length === 0) return;
      this.stopAutoPlay();
      this.exitRetryMode(true);
      this.engine.restart();
      this.isReviewRunning = true;

      const tier = this.dom.selReviewDepth.value || 'standard';
      const positions = [{ idx: 0, fen: this.game.root.fen }];
      for (let i = 0; i < this.mainLine.length; i++) {
        positions.push({ idx: i + 1, fen: this.mainLine[i].fen });
      }

      this.dom.btnRunReview.textContent = this.t('btnStop');
      this.dom.btnRunReview.classList.remove('primary');
      this.dom.reviewProgressFill.style.width = '2%';
      this.dom.reviewStatusText.textContent = this.t('statusAnalyzing', { cur: 0, total: positions.length });

      this.engine.analyzeBatch({
        positions,
        tier,
        onProgress: (prog) => {
          this.evalMap[prog.item.idx] = prog.item;
          const pct = Math.round((prog.completed / prog.total) * 100);
          this.dom.reviewProgressFill.style.width = pct + '%';
          this.dom.reviewStatusText.textContent = this.t('statusAnalyzing', { cur: prog.completed, total: prog.total });
        },
        onDone: (res) => {
          for (const item of res.results) {
            if (item) this.evalMap[item.idx] = item;
          }
          this.isReviewRunning = false;
          this.lastUsedDepth = res.depthUsed || 7;
          this.reviewSummary = analyzeGameNodes(this.game, this.evalMap);
          if (this.reviewSummary.detectedOpening && this.reviewSummary.detectedOpening.name) {
            this.game.opening = this.reviewSummary.detectedOpening.name;
            this.game.eco = this.reviewSummary.detectedOpening.eco;
          }
          this._updateReviewStatusBanner(this.lastUsedDepth);
          this._renderReviewSummary();
          this._renderMoveList();
          this._updateOpeningBanner();
          this._saveToHistory();
          this.selectNode(this.currentNode, false, false);
        }
      });
    }

    stopReview() {
      if (!this.isReviewRunning) return;
      this.isReviewRunning = false;
      this.engine.restart();
      this._updateReviewStatusBanner();
    }

    _updateReviewStatusBanner(completedDepth) {
      if (this.isReviewRunning) {
        this.dom.btnRunReview.textContent = this.t('btnStop');
        this.dom.btnRunReview.classList.remove('primary');
        return;
      }
      this.dom.btnRunReview.classList.add('primary');
      if (this.reviewSummary) {
        const d = completedDepth || this.lastUsedDepth || 7;
        this.dom.btnRunReview.textContent = this.t('btnReanalyze');
        this.dom.reviewStatusText.textContent = this.t('statusDone', { depth: d });
        this.dom.reviewProgressFill.style.width = '100%';
      } else {
        this.dom.btnRunReview.textContent = this.t('btnAnalyze');
        this.dom.reviewStatusText.textContent = this.t('statusReady');
        this.dom.reviewProgressFill.style.width = '0%';
      }
    }

    selectNode(node, playSound, animate) {
      if (!node) return;
      if (this.retryState && node !== this.retryState.anchorNode) {
        this.exitRetryMode(true);
      }
      this.currentNode = node;
      this.showingBestPreview = false;

      const isMain = this.mainLineSet.has(node);
      this.dom.btnExitVariation.classList.toggle('hidden', isMain);
      this.dom.btnDeleteVariation.classList.toggle('hidden', isMain);

      const lastMove = node.ply > 0 && node.from !== undefined ? { from: node.from, to: node.to } : null;
      let soundType = null;
      if (playSound === 'tick') {
        soundType = 'tick';
      } else if (playSound && node.ply > 0) {
        if (node.promo) soundType = 'promote';
        else if (node.flags & global.ChessCore.FLAG_CASTLE) soundType = 'castle';
        else if (node.captured) soundType = 'capture';
        else soundType = 'move';
      }

      const ana = node.analysis || null;
      const liveEval = (!ana && this.liveEvalResult && this.liveEvalResult.fen === node.fen) ? this.liveEvalResult : null;
      const isErr = ana && (ana.cls === 'mistake' || ana.cls === 'blunder' || ana.cls === 'miss');
      const liveBest = (this.liveEvalResult && this.liveEvalResult.fen === node.fen) ? this.liveEvalResult.bestUci : null;
      const bestMoveUci = isErr ? null : (ana ? ana.afterBestUci : liveBest);
      const threatMoveUci = isErr ? (ana ? ana.afterBestUci : liveBest) : null;
      const playedBadge = (ana && ana.cls && node.to !== undefined) ? { sq: node.to, cls: ana.cls } : null;

      this.boardUI.setState({
        fen: node.fen,
        lastMove,
        bestMoveUci,
        threatMoveUci,
        playedBadge,
        playSound: soundType,
        animate: !!animate,
        hideOverlays: !!this.retryState
      });

      this._updatePlayersUI();
      this._updateEvalBar(
        ana ? ana.cp : (liveEval ? liveEval.cp : 0),
        ana ? ana.mateIn : (liveEval ? liveEval.mateIn : 0),
        node.isCheckmate,
        node.ply % 2 === 1 ? 'w' : 'b'
      );
      this._renderCoachCard();
      this._renderEvalGraph();
      this._renderTimeChart();
      this._updateMoveListSelection();

      const totalMain = this.mainLine.length;
      this.dom.moveCounterText.textContent = `${node.ply} / ${totalMain}`;

      if (!this.retryState) {
        this._triggerLiveAnalysis();
      }
    }

    _triggerLiveAnalysis() {
      if (!this.currentNode || !this.dom.chkEngineLive.checked) return;
      if (this.isReviewRunning) return; // Wait until batch review finishes

      const targetNode = this.currentNode;
      clearTimeout(this.liveDebounce);
      this.liveDebounce = setTimeout(() => {
        if (this.currentNode !== targetNode || this.isReviewRunning) return;
        this.dom.engineDepthLabel.textContent = `${this.t('depthLabel')} ...`;
        this.engine.stop();
        const mpv = Number(this.dom.selLiveMultiPv ? this.dom.selLiveMultiPv.value : 3) || 3;
        this.engine.analyzePosition({
          fen: targetNode.fen,
          multiPV: mpv,
          onProgress: (res) => {
            if (this.currentNode !== targetNode) return;
            this._applyLiveEngineResult(targetNode, res);
          },
          onDone: (res) => {
            if (this.currentNode !== targetNode) return;
            this._applyLiveEngineResult(targetNode, res);
          }
        });
      }, 45);
    }

    _applyLiveEngineResult(node, res) {
      if (!res || !res.lines || !res.lines.length) return;
      const top = res.lines[0];
      this.liveEvalResult = {
        fen: node.fen,
        bestUci: top.bestMove,
        cp: top.cp,
        mateIn: top.mateIn,
        depth: res.depth,
        nodes: res.nodes,
        lines: res.lines
      };

      const nodesStr = res.nodes >= 1000 ? (res.nodes / 1000).toFixed(1) + 'k' : String(res.nodes);
      this.dom.engineDepthLabel.textContent = `${this.t('depthLabel')} ${res.depth} • ${nodesStr} ${this.t('nodesLabel')}`;

      if (!node.analysis || !this.mainLineSet.has(node)) {
        this._updateEvalBar(top.cp, top.mateIn, res.isCheckmate, res.winner);
      }
      if (!this.showingBestPreview && !this.retryState) {
        const ana = node.analysis;
        const isErr = ana && (ana.cls === 'mistake' || ana.cls === 'blunder' || ana.cls === 'miss');
        if (isErr) {
          this.boardUI.setBestArrow(null);
          this.boardUI.setThreatArrow(top.bestMove);
        } else {
          this.boardUI.setThreatArrow(null);
          this.boardUI.setBestArrow(top.bestMove);
        }
      }
      this._renderPvLines(node.fen, res.lines);
      if (!node.analysis || !this.mainLineSet.has(node)) {
        this._renderCoachCard();
      } else {
        this._updateBestMoveButtonState();
      }
    }

    _renderPvLines(fen, lines) {
      this.dom.pvLinesList.innerHTML = '';
      for (const line of lines) {
        if (!line.pv || !line.pv.length) continue;
        const evalTxt = formatEvalText(line.cp, line.mateIn);
        const isWhiteAdv = line.mateIn > 0 || (line.mateIn === 0 && line.cp >= 0);
        const tokens = pvUciToSan(fen, line.pv, 7);

        const row = document.createElement('div');
        row.className = 'pv-line-item';

        const pill = document.createElement('span');
        pill.className = `pv-eval-pill ${isWhiteAdv ? 'white-adv' : 'black-adv'}`;
        pill.textContent = evalTxt;

        const movesWrap = document.createElement('span');
        movesWrap.className = 'pv-moves-text';

        tokens.forEach((tok, idx) => {
          const span = document.createElement('span');
          span.className = 'pv-move-tok';
          const prefix = tok.wasWhite ? `${tok.ply}. ` : (idx === 0 ? `${tok.ply}... ` : '');
          span.textContent = prefix + tok.san;
          span.addEventListener('click', (e) => {
            e.stopPropagation();
            this._playPvPrefix(line.pv, idx + 1);
          });
          movesWrap.appendChild(span);
        });

        row.append(pill, movesWrap);
        row.addEventListener('click', () => this.handleBoardUserMove(line.pv[0]));
        this.dom.pvLinesList.appendChild(row);
      }
    }

    _playPvPrefix(pvUcis, count) {
      if (!pvUcis || !count) return;
      for (let i = 0; i < count && i < pvUcis.length; i++) {
        this.handleBoardUserMove(pvUcis[i]);
      }
    }

    handleBoardUserMove(uci) {
      if (!this.currentNode) return;
      this.stopAutoPlay();

      // Intercept user moves during Retry Mistake Mode!
      if (this.retryState && !this.retryState.solved && this.currentNode === this.retryState.anchorNode) {
        this._handleRetryAttempt(uci);
        return;
      }

      // Check if existing child matches
      const existing = this.currentNode.children.find((c) => c.uci === uci);
      if (existing) {
        this.selectNode(existing, true, true);
        return;
      }

      const b = new ChessBoard(this.currentNode.fen);
      const res = b.makeMove(uci);
      if (!res) return;

      const node = {
        id: 'var_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        ply: this.currentNode.ply + 1,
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
        turn: b.turn,
        parent: this.currentNode,
        children: [],
        comment: ''
      };
      this.currentNode.children.push(node);
      this._renderMoveList();
      this.selectNode(node, true, false);
    }

    // ==================== RETRY MISTAKE MODE ====================
    _getMistakeNodes() {
      return this.mainLine.filter((n) => n.analysis && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(n.analysis.cls));
    }

    startPracticeMistakes() {
      const mistakes = this._getMistakeNodes();
      if (!mistakes.length) {
        this.showToast(this.t('retryNoMistakes'));
        return;
      }
      const curPly = this.currentNode ? this.currentNode.ply : 0;
      const first = mistakes.find((m) => m.ply >= curPly && ['mistake', 'miss', 'blunder'].includes(m.analysis.cls))
        || mistakes.find((m) => ['mistake', 'miss', 'blunder'].includes(m.analysis.cls))
        || mistakes[0];
      this.startRetryForNode(first);
    }

    startRetryForNode(mistakeNode) {
      if (!mistakeNode || !mistakeNode.parent || !mistakeNode.analysis) return;
      this.stopAutoPlay();
      this.switchTab('review');
      this.retryState = {
        mistakeNode,
        anchorNode: mistakeNode.parent,
        solved: false,
        attemptToken: 0
      };
      const isWhite = mistakeNode.ply % 2 === 1;
      this.dom.retryBanner.className = 'retry-banner';
      this.dom.retryPromptText.textContent = this.t(isWhite ? 'retryPromptW' : 'retryPromptB', { san: mistakeNode.san });
      this.dom.btnRevealRetry.classList.remove('hidden');
      this.dom.btnNextMistakeRetry.classList.add('hidden');
      this.selectNode(mistakeNode.parent, false, false);
    }

    _handleRetryAttempt(uci) {
      const st = this.retryState;
      if (!st) return;
      const b = new ChessBoard(st.anchorNode.fen);
      const res = b.makeMove(uci);
      if (!res) return;

      const token = ++st.attemptToken;
      const soundType = res.promo ? 'promote' : ((res.flags & global.ChessCore.FLAG_CASTLE) ? 'castle' : (res.captured ? 'capture' : 'move'));
      this.boardUI.setState({
        fen: res.fen,
        lastMove: { from: res.from, to: res.to },
        bestMoveUci: null,
        threatMoveUci: null,
        playedBadge: null,
        playSound: soundType,
        animate: false,
        hideOverlays: true
      });
      this.dom.retryPromptText.textContent = this.t('retryEvaluating');

      const finishEval = (evalRes) => {
        if (!this.retryState || this.retryState !== st || st.attemptToken !== token) return;
        const verdict = evaluateRetryAttempt(st.mistakeNode, res.uci, res.san, evalRes);
        const msg = this.lang === 'es' ? verdict.msgEs : verdict.msgEn;
        this.dom.retryPromptText.textContent = msg;

        if (verdict.status === 'perfect' || verdict.status === 'good') {
          st.solved = true;
          this.dom.retryBanner.className = 'retry-banner retry-success';
          this.dom.btnRevealRetry.classList.add('hidden');
          this.dom.btnNextMistakeRetry.classList.remove('hidden');
          this.boardUI.sound.play('retrySuccess');
          this.boardUI.setState({
            fen: res.fen,
            lastMove: { from: res.from, to: res.to },
            bestMoveUci: null,
            playedBadge: { sq: res.to, cls: verdict.cls },
            playSound: null,
            animate: false,
            hideOverlays: false
          });
        } else {
          this.dom.retryBanner.className = 'retry-banner retry-warn';
          this.boardUI.sound.play('retryFail');
          this.boardUI.setState({
            fen: res.fen,
            lastMove: { from: res.from, to: res.to },
            playedBadge: { sq: res.to, cls: verdict.cls },
            playSound: null,
            animate: false,
            hideOverlays: false
          });
          setTimeout(() => {
            if (this.retryState === st && !st.solved && st.attemptToken === token) {
              this.selectNode(st.anchorNode, false, false);
            }
          }, 950);
        }
      };

      // Quick immediate check if exact engine best move matched
      if (res.uci === st.mistakeNode.analysis.bestUci) {
        finishEval({ lines: [] });
        return;
      }

      this.engine.analyzePosition({
        fen: res.fen,
        maxDepth: 11,
        timeLimitMs: 550,
        multiPV: 1,
        onDone: finishEval
      });
    }

    revealRetrySolution() {
      const st = this.retryState;
      if (!st || !st.mistakeNode.analysis || !st.mistakeNode.analysis.bestUci) return;
      const bestUci = st.mistakeNode.analysis.bestUci;
      const b = new ChessBoard(st.anchorNode.fen);
      const res = b.makeMove(bestUci);
      if (!res) return;
      st.solved = true;
      this.dom.retryBanner.className = 'retry-banner retry-success';
      this.dom.retryPromptText.textContent = (this.lang === 'es' ? 'Solución: ' : 'Solution: ') + (st.mistakeNode.analysis.bestLineStr || res.san);
      this.dom.btnRevealRetry.classList.add('hidden');
      this.dom.btnNextMistakeRetry.classList.remove('hidden');
      this.boardUI.setState({
        fen: res.fen,
        lastMove: { from: res.from, to: res.to },
        bestMoveUci: null,
        playedBadge: { sq: res.to, cls: 'best' },
        playSound: 'move',
        animate: true,
        hideOverlays: false
      });
    }

    jumpNextRetryMistake() {
      const mistakes = this._getMistakeNodes();
      if (!mistakes.length) {
        this.exitRetryMode();
        return;
      }
      const curPly = this.retryState ? this.retryState.mistakeNode.ply : 0;
      const next = mistakes.find((m) => m.ply > curPly) || mistakes[0];
      this.startRetryForNode(next);
    }

    exitRetryMode(keepPosition) {
      if (!this.retryState) return;
      const target = this.retryState.mistakeNode;
      this.retryState = null;
      this.dom.retryBanner.classList.add('hidden');
      if (!keepPosition && target) {
        this.selectNode(target, false, false);
      }
    }

    playBestMovePreview() {
      if (!this.currentNode) return;
      const node = this.currentNode;
      const ana = node.analysis || null;
      const liveBest = (this.liveEvalResult && this.liveEvalResult.fen === node.fen) ? this.liveEvalResult.bestUci : null;
      const hasAlt = !!(ana && ana.bestUci && ana.bestUci !== node.uci && node.parent);
      const targetUci = hasAlt ? ana.bestUci : ((ana && ana.afterBestUci) || liveBest);
      if (!targetUci) return;

      const isEs = this.lang !== 'en';
      if (hasAlt) {
        const lineTxt = ana.bestLineStr ? ` • ${ana.bestLineStr}` : '';
        const whyTxt = isEs ? ana.bestWhyEs : ana.bestWhyEn;
        this._bestPreviewInfo = {
          title: `${isEs ? '★ Mejor alternativa' : '★ Best alternative'}: ${ana.bestSan || targetUci}${lineTxt}`,
          desc: whyTxt
            ? (whyTxt.charAt(0).toUpperCase() + whyTxt.slice(1) + '.')
            : (isEs ? 'Mantiene el control y evita la imprecisión de la partida.' : 'Keeps the advantage and avoids the inaccuracy played in the game.')
        };
        const parent = node.parent;
        this.selectNode(parent, false);
        this.handleBoardUserMove(targetUci);
      } else {
        const b = new ChessBoard(node.fen);
        const bm = b.uciToMove(targetUci);
        const bestSan = bm ? b.moveToSan(bm) : targetUci;
        const motifs = b.detectMoveMotifs ? b.detectMoveMotifs(targetUci) : {};
        const why = describeMoveMotifs(motifs);
        const pv = (ana && ana.afterPv && ana.afterPv.length)
          ? formatPvString(node.fen, ana.afterPv, 5)
          : ((this.liveEvalResult && this.liveEvalResult.fen === node.fen && this.liveEvalResult.lines[0])
              ? formatPvString(node.fen, this.liveEvalResult.lines[0].pv, 5)
              : bestSan);
        this._bestPreviewInfo = {
          title: `${isEs ? '★ Mejor continuación' : '★ Best continuation'}: ${pv}`,
          desc: (isEs ? why.es : why.en)
            ? ((isEs ? why.es : why.en).charAt(0).toUpperCase() + (isEs ? why.es : why.en).slice(1) + '.')
            : (isEs ? 'Jugada recomendada por el motor en esta posición.' : 'Top engine recommendation in this position.')
        };
        this.handleBoardUserMove(targetUci);
      }
      this.showingBestPreview = true;
    }

    exitVariation() {
      if (!this.currentNode) return;
      let cur = this.currentNode;
      while (cur && !this.mainLineSet.has(cur)) {
        cur = cur.parent;
      }
      this.selectNode(cur || this.game.root, 'tick');
    }

    deleteCurrentVariation() {
      if (!this.currentNode || this.mainLineSet.has(this.currentNode)) return;
      let branchHead = this.currentNode;
      while (branchHead.parent && !this.mainLineSet.has(branchHead.parent)) {
        branchHead = branchHead.parent;
      }
      const anchor = branchHead.parent;
      if (anchor && anchor.children) {
        anchor.children = anchor.children.filter((c) => c !== branchHead);
      }
      this._renderMoveList();
      this.selectNode(anchor || this.game.root, 'tick');
      this.showToast(this.t('varDeletedToast'));
    }

    toggleFlip(showToast) {
      this.flipped = !this.flipped;
      this.boardUI.setFlipped(this.flipped);
      this.dom.evalBar.classList.toggle('flipped', this.flipped);
      this._syncFlipButtons();
      this._updatePlayersUI();
      if (this.currentNode) {
        const ana = this.currentNode.analysis;
        const liveEval = (!ana && this.liveEvalResult && this.liveEvalResult.fen === this.currentNode.fen) ? this.liveEvalResult : null;
        this._updateEvalBar(
          ana ? ana.cp : (liveEval ? liveEval.cp : 0),
          ana ? ana.mateIn : (liveEval ? liveEval.mateIn : 0),
          this.currentNode.isCheckmate,
          this.currentNode.ply % 2 === 1 ? 'w' : 'b'
        );
      }
      if (showToast) {
        this.showToast(this.t(this.flipped ? 'flippedToastB' : 'flippedToastW'));
      }
    }

    _updateEvalBar(cp, mateIn, isCheckmate, winner) {
      const pct = evalToBarPercent(cp, mateIn, isCheckmate, winner);
      this.dom.evalBarFill.style.height = pct + '%';

      const txt = formatEvalText(cp, mateIn, isCheckmate, winner);
      const whiteWinning = isCheckmate ? winner === 'w' : (mateIn > 0 || (mateIn === 0 && cp >= 0));
      if (this.flipped) {
        this.dom.evalLabelTop.textContent = whiteWinning ? txt : '';
        this.dom.evalLabelBottom.textContent = !whiteWinning ? txt : '';
      } else {
        this.dom.evalLabelBottom.textContent = whiteWinning ? txt : '';
        this.dom.evalLabelTop.textContent = !whiteWinning ? txt : '';
      }
    }

    _updatePlayersUI() {
      if (!this.game || !this.currentNode) return;
      const b = new ChessBoard(this.currentNode.fen);
      const mat = b.getCapturedAndMaterial();

      // Determine latest known clocks at current ply
      let wClk = this.game.baseTimeSec || 0;
      let bClk = this.game.baseTimeSec || 0;
      let walk = this.currentNode;
      let foundW = false, foundB = false;
      while (walk && walk.ply > 0 && (!foundW || !foundB)) {
        if (typeof walk.clockSec === 'number') {
          if (walk.ply % 2 === 1 && !foundW) { wClk = walk.clockSec; foundW = true; }
          if (walk.ply % 2 === 0 && !foundB) { bClk = walk.clockSec; foundB = true; }
        }
        walk = walk.parent;
      }

      const formatClk = (sec) => {
        if (!this.game.baseTimeSec && !foundW && !foundB) return '--:--';
        const s = Math.max(0, Math.round(sec));
        const m = Math.floor(s / 60);
        const r = s % 60;
        return `${m}:${String(r).padStart(2, '0')}`;
      };

      const whiteInfo = {
        name: this.game.white || 'White',
        rating: this.game.whiteElo ? `(${this.game.whiteElo})` : '',
        avatar: this.game.whiteAvatar,
        flag: this.game.white === 'Tataro_M',
        captured: mat.capturedByWhite,
        capturedColor: 'b',
        adv: mat.whiteAdv,
        clock: formatClk(wClk),
        clockClass: 'white-clock',
        active: b.turn === global.ChessCore.WHITE && !this.currentNode.isCheckmate
      };
      const blackInfo = {
        name: this.game.black || 'Black',
        rating: this.game.blackElo ? `(${this.game.blackElo})` : '',
        avatar: this.game.blackAvatar,
        flag: false,
        captured: mat.capturedByBlack,
        capturedColor: 'w',
        adv: mat.blackAdv,
        clock: formatClk(bClk),
        clockClass: 'black-clock',
        active: b.turn === global.ChessCore.BLACK && !this.currentNode.isCheckmate
      };

      const top = this.flipped ? whiteInfo : blackInfo;
      const bot = this.flipped ? blackInfo : whiteInfo;

      this._applyPlayerBar(top, {
        avatar: this.dom.topAvatar, name: this.dom.topName, rating: this.dom.topRating,
        flag: this.dom.topFlag, captured: this.dom.topCaptured, clock: this.dom.topClock
      });
      this._applyPlayerBar(bot, {
        avatar: this.dom.bottomAvatar, name: this.dom.bottomName, rating: this.dom.bottomRating,
        flag: this.dom.bottomFlag, captured: this.dom.bottomCaptured, clock: this.dom.bottomClock
      });
    }

    _applyPlayerBar(info, els) {
      els.name.textContent = info.name;
      els.rating.textContent = info.rating;
      els.flag.classList.toggle('hidden', !info.flag);

      if (info.avatar) {
        els.avatar.innerHTML = `<img src="${info.avatar}" alt="">`;
      } else {
        els.avatar.innerHTML = `<span class="player-avatar-fallback">${(info.name[0] || '?').toUpperCase()}</span>`;
      }

      els.clock.textContent = info.clock;
      els.clock.className = `player-clock ${info.clockClass}${info.active ? ' active' : ''}`;

      // Render captured pieces sprite spans
      const c = info.captured;
      const col = info.capturedColor; // 'w' or 'b'
      let html = '';
      if (c.p === 1) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-pawn"></span>`;
      else if (c.p >= 2) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-${Math.min(8, c.p)}-pawns"></span>`;

      if (c.b === 1) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-bishop"></span>`;
      else if (c.b >= 2) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-2-bishops"></span>`;

      if (c.n === 1) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-knight"></span>`;
      else if (c.n >= 2) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-2-knights"></span>`;

      if (c.r === 1) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-rook"></span>`;
      else if (c.r >= 2) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-2-rooks"></span>`;

      if (c.q >= 1) html += `<span class="captured-pieces-cpiece captured-pieces-${col}-queen"></span>`;

      if (info.adv > 0) html += `<span class="captured-pieces-cpiece captured-pieces-score">+${info.adv}</span>`;
      els.captured.innerHTML = html;
    }

    _renderReviewSummary() {
      if (!this.reviewSummary) return;
      const s = this.reviewSummary;
      this.dom.accWhiteVal.textContent = s.whiteAccuracy.toFixed(1) + '%';
      this.dom.accBlackVal.textContent = s.blackAccuracy.toFixed(1) + '%';
      this.dom.accWhiteElo.textContent = `Est. ${s.whiteEstElo}`;
      this.dom.accBlackElo.textContent = `Est. ${s.blackEstElo}`;
      this.dom.accWhiteAcpl.textContent = `ACPL ${s.whiteAcpl !== undefined ? s.whiteAcpl : '--'}`;
      this.dom.accBlackAcpl.textContent = `ACPL ${s.blackAcpl !== undefined ? s.blackAcpl : '--'}`;

      // Phase breakdown
      this.dom.phasesCard.classList.remove('hidden');
      const fmtPh = (v) => (v === null || v === undefined) ? '--' : `${v.toFixed(0)}%`;
      this.dom.phOpeningW.textContent = fmtPh(s.phases.w.opening);
      this.dom.phOpeningB.textContent = fmtPh(s.phases.b.opening);
      this.dom.phMiddleW.textContent = fmtPh(s.phases.w.middlegame);
      this.dom.phMiddleB.textContent = fmtPh(s.phases.b.middlegame);
      this.dom.phEndW.textContent = fmtPh(s.phases.w.endgame);
      this.dom.phEndB.textContent = fmtPh(s.phases.b.endgame);

      this._renderTallyTable();
      this._renderKeyMoments();
      this._renderEvalGraph();
      const hasMistakes = this._getMistakeNodes().length > 0;
      this.dom.btnPracticeMistakes.classList.toggle('hidden', !hasMistakes);
    }

    _renderTallyTable() {
      const order = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
      const wc = this.reviewSummary ? this.reviewSummary.whiteCounts : {};
      const bc = this.reviewSummary ? this.reviewSummary.blackCounts : {};
      this.dom.tallyCard.innerHTML = '';
      for (const key of order) {
        const cls = CLASSIFICATIONS[key];
        const label = this.lang === 'es' ? cls.labelEs : cls.labelEn;
        const wNum = wc[key] !== undefined ? wc[key] : '--';
        const bNum = bc[key] !== undefined ? bc[key] : '--';
        const hasAny = (typeof wNum === 'number' && wNum > 0) || (typeof bNum === 'number' && bNum > 0);
        const row = document.createElement('div');
        row.className = 'tally-row' + (hasAny ? ' clickable' : '');
        row.innerHTML = `
          <span class="tally-num" style="color:${wNum > 0 ? cls.color : 'var(--text-secondary)'}">${wNum}</span>
          <span class="tally-mid">
            ${getClassificationSvg(key, 17)}
            <span>${label}</span>
          </span>
          <span class="tally-num" style="color:${bNum > 0 ? cls.color : 'var(--text-secondary)'}">${bNum}</span>
        `;
        if (hasAny) {
          row.addEventListener('click', () => this.jumpToClassification(key));
        }
        this.dom.tallyCard.appendChild(row);
      }
    }

    jumpToClassification(clsKey) {
      const matches = this.mainLine.filter((n) => n.analysis && n.analysis.cls === clsKey);
      if (!matches.length) return;
      const curPly = this.currentNode ? this.currentNode.ply : 0;
      const next = matches.find((n) => n.ply > curPly) || matches[0];
      if (next) this.selectNode(next, true, true);
    }

    _renderKeyMoments() {
      if (!this.reviewSummary) return;
      const km = this.reviewSummary.keyMoments;
      this.dom.keyMomentsCard.classList.remove('hidden');
      this.dom.keyMomentsList.innerHTML = '';
      if (!km.length) {
        this.dom.keyMomentsList.innerHTML = `<span style="font-size:12px;color:var(--text-secondary)">${this.t('noKeyMoments')}</span>`;
        return;
      }
      for (const item of km) {
        const moveNo = Math.ceil(item.ply / 2);
        const dots = item.ply % 2 === 1 ? '.' : '...';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'key-moment-pill';
        btn.innerHTML = `${getClassificationSvg(item.cls, 15)} <span>${moveNo}${dots} ${item.san}</span>`;
        btn.addEventListener('click', () => this.selectNode(item.node, true, true));
        this.dom.keyMomentsList.appendChild(btn);
      }
    }

    _getBestMoveForButton(node) {
      if (!node) return null;
      const ana = node.analysis || null;
      const liveBest = (this.liveEvalResult && this.liveEvalResult.fen === node.fen) ? this.liveEvalResult.bestUci : null;
      if (ana && ana.bestUci && ana.bestUci !== node.uci && node.parent) {
        return { isAlt: true, uci: ana.bestUci, san: ana.bestSan || ana.bestUci };
      }
      const nextUci = (ana && ana.afterBestUci) || liveBest;
      if (!nextUci) return null;
      const b = new ChessBoard(node.fen);
      const m = b.uciToMove(nextUci);
      return { isAlt: false, uci: nextUci, san: m ? b.moveToSan(m) : nextUci };
    }

    _updateBestMoveButtonState() {
      const node = this.currentNode;
      const bestInfo = this._getBestMoveForButton(node);
      if (bestInfo) {
        const isEs = this.lang !== 'en';
        this.dom.coachActions.classList.remove('hidden');
        this.dom.btnShowBestMove.classList.remove('hidden');
        this.dom.btnShowBestMove.textContent = bestInfo.isAlt
          ? `${isEs ? '★ Ver mejor' : '★ Show Best'}: ${bestInfo.san}`
          : `${isEs ? '★ Mejor jugada' : '★ Show Best Move'}: ${bestInfo.san}`;
      } else {
        this.dom.btnShowBestMove.classList.add('hidden');
      }
    }

    _renderCoachCard() {
      const node = this.currentNode;
      if (!node) return;
      const isMain = this.mainLineSet.has(node);
      const isEs = this.lang !== 'en';

      this.dom.coachActions.classList.add('hidden');
      this.dom.btnRetryMove.classList.add('hidden');
      this.dom.btnShowBestMove.classList.add('hidden');
      this.dom.btnBackMainline.classList.add('hidden');
      this.dom.coachBestBox.classList.add('hidden');

      const previewInfo = this._bestPreviewInfo || null;
      this._bestPreviewInfo = null;

      // Explain unanalyzed or exploratory variation moves using board motifs
      const getMotifExplanation = () => {
        if (!node.parent || !node.uci) return '';
        const bPrev = new ChessBoard(node.parent.fen);
        const motifs = bPrev.detectMoveMotifs ? bPrev.detectMoveMotifs(node.uci) : {};
        const why = describeMoveMotifs(motifs);
        const txt = isEs ? why.es : why.en;
        if (motifs.leavesSelfHanging && !motifs.isCheckmate) {
          return (txt ? txt.charAt(0).toUpperCase() + txt.slice(1) + '. ' : '') +
            (isEs ? 'Cuidado: deja una pieza vulnerable.' : 'Watch out: leaves a piece vulnerable.');
        }
        return txt ? (txt.charAt(0).toUpperCase() + txt.slice(1) + '.') : '';
      };

      if (!isMain) {
        this.dom.coachIcon.innerHTML = '';
        this.dom.coachTitle.textContent = this.t('variationTitle');
        this.dom.coachTitle.style.color = 'var(--accent-blue)';
        const bCur = new ChessBoard(node.fen);
        const varBook = node.ply <= 28 ? lookupOpening(bCur) : null;
        if (varBook && this.mainLine.length === 0) {
          this.game.opening = varBook.name;
          this.game.eco = varBook.eco;
          this._updateOpeningBanner();
        }
        const liveEval = (this.liveEvalResult && this.liveEvalResult.fen === node.fen) ? this.liveEvalResult : null;
        const metaVar = [`${Math.ceil(node.ply / 2)}${node.ply % 2 === 1 ? '.' : '...'} ${node.san || ''}`];
        if (liveEval) metaVar.push(formatEvalText(liveEval.cp, liveEval.mateIn));
        if (varBook) metaVar.push(`📖 ${varBook.eco} ${varBook.name}`);
        this.dom.coachMoveMeta.textContent = metaVar.join(' • ');
        const motifTxt = getMotifExplanation();
        const bookNote = varBook
          ? (isEs ? `Jugada teórica (${varBook.eco} ${varBook.name}). ` : `Book theory (${varBook.eco} ${varBook.name}). `)
          : '';
        this.dom.coachText.textContent = `${bookNote}${motifTxt ? motifTxt + ' ' : ''}${this.t('variationDesc')}`;
        if (previewInfo) {
          this.dom.coachBestTitle.textContent = previewInfo.title;
          this.dom.coachBestLine.textContent = previewInfo.desc;
          this.dom.coachBestBox.classList.remove('hidden');
        }
        this.dom.coachActions.classList.remove('hidden');
        this.dom.btnBackMainline.classList.remove('hidden');
        this._updateBestMoveButtonState();
        return;
      }

      if (node.ply === 0) {
        this.dom.coachIcon.innerHTML = '';
        this.dom.coachTitle.textContent = this.t('startPosTitle');
        this.dom.coachTitle.style.color = 'var(--text-bright)';
        this.dom.coachMoveMeta.textContent = '';
        this.dom.coachText.textContent = this.t('startPosDesc');
        this._updateBestMoveButtonState();
        return;
      }

      const moveLabel = `${Math.ceil(node.ply / 2)}${node.ply % 2 === 1 ? '. ' : '... '}${node.san}`;
      const timeTxt = typeof node.timeSpentSec === 'number' ? ` • ${node.timeSpentSec.toFixed(1)}s` : '';

      if (node.analysis) {
        const ana = node.analysis;
        const cls = CLASSIFICATIONS[ana.cls] || CLASSIFICATIONS.good;
        this.dom.coachIcon.innerHTML = getClassificationSvg(ana.cls, 22);
        this.dom.coachTitle.textContent = `${moveLabel} — ${isEs ? cls.labelEs : cls.labelEn}`;
        this.dom.coachTitle.style.color = cls.color;
        this.dom.coachMoveMeta.textContent = `${ana.evalText}${timeTxt}`;
        this.dom.coachText.textContent = isEs ? ana.coachEs : ana.coachEn;

        if (ana.bestUci && ana.bestUci !== node.uci) {
          const isErr = (ana.cls === 'inaccuracy' || ana.cls === 'mistake' || ana.cls === 'miss' || ana.cls === 'blunder');
          if (isErr) {
            this.dom.btnRetryMove.classList.remove('hidden');
          }
          if (ana.bestLineStr) {
            this.dom.coachBestTitle.textContent = `${isEs ? 'Mejor línea' : 'Best line'}: ${ana.bestLineStr}`;
            const whyB = isEs ? ana.bestWhyEs : ana.bestWhyEn;
            this.dom.coachBestLine.textContent = whyB ? (whyB.charAt(0).toUpperCase() + whyB.slice(1) + '.') : '';
            this.dom.coachBestLine.classList.toggle('hidden', !whyB);
            this.dom.coachBestBox.classList.remove('hidden');
          }
        }
        this._updateBestMoveButtonState();
      } else {
        this.dom.coachIcon.innerHTML = '';
        this.dom.coachTitle.textContent = moveLabel;
        this.dom.coachTitle.style.color = 'var(--text-bright)';
        const liveEval = (this.liveEvalResult && this.liveEvalResult.fen === node.fen) ? this.liveEvalResult : null;
        const metaParts = [];
        if (liveEval) metaParts.push(formatEvalText(liveEval.cp, liveEval.mateIn));
        if (typeof node.timeSpentSec === 'number') metaParts.push(`${node.timeSpentSec.toFixed(1)}s`);
        const b = new ChessBoard(node.fen);
        const unanaBook = node.ply <= 28 ? lookupOpening(b) : null;
        if (unanaBook) {
          metaParts.push(`📖 ${unanaBook.eco} ${unanaBook.name}`);
        }
        this.dom.coachMoveMeta.textContent = metaParts.join(' • ');
        const motifTxt = getMotifExplanation();
        if (b.isCheckmate()) {
          this.dom.coachText.textContent = node.ply % 2 === 1 ? this.t('checkmateWhite') : this.t('checkmateBlack');
        } else if (b.isStalemate()) {
          this.dom.coachText.textContent = this.t('stalemate');
        } else if (unanaBook) {
          const bookTxt = isEs
            ? `Jugada de libro: ${unanaBook.eco} ${unanaBook.name}.`
            : `Book move: ${unanaBook.eco} ${unanaBook.name}.`;
          this.dom.coachText.textContent = motifTxt ? `${bookTxt} ${motifTxt}` : bookTxt;
        } else {
          const turnTxt = b.turn === global.ChessCore.WHITE ? this.t('whiteTurn') : this.t('blackTurn');
          this.dom.coachText.textContent = motifTxt ? `${motifTxt} (${turnTxt})` : turnTxt;
        }
        this._updateBestMoveButtonState();
      }
    }

    _renderEvalGraph() {
      const svg = this.dom.evalGraphSvg;
      const W = 400, H = 90, MID = 45;
      const series = this.reviewSummary ? this.reviewSummary.evalSeries : null;

      if (!series || series.length < 2) {
        svg.innerHTML = `
          <rect x="0" y="0" width="${W}" height="${MID}" fill="#1E1C19"/>
          <rect x="0" y="${MID}" width="${W}" height="${MID}" fill="#2E2C28"/>
          <line x1="0" y1="${MID}" x2="${W}" y2="${MID}" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
        `;
        return;
      }

      const n = series.length - 1;
      const pts = series.map((pt, i) => {
        const x = (i / n) * W;
        const y = H - 4 - pt.winWhite * (H - 8);
        return { x, y, pt };
      });

      // White polygon (area between curve and bottom, clipped above MID? Better: area between curve and MID)
      const curvePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const areaPts = `0,${MID} ` + curvePts + ` ${W},${MID}`;

      let dotsHtml = '';
      for (const p of pts) {
        if (!p.pt.cls) continue;
        const c = CLASSIFICATIONS[p.pt.cls];
        if (['brilliant', 'great', 'mistake', 'miss', 'blunder'].includes(p.pt.cls)) {
          dotsHtml += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.9" fill="${c.color}" stroke="#1B1917" stroke-width="0.9"/>`;
        }
      }

      const curPly = Math.min(n, this.currentNode ? this.currentNode.ply : 0);
      const curX = ((curPly / n) * W).toFixed(1);

      svg.innerHTML = `
        <defs>
          <clipPath id="clipAboveMid"><rect x="0" y="0" width="${W}" height="${MID}"/></clipPath>
          <clipPath id="clipBelowMid"><rect x="0" y="${MID}" width="${W}" height="${MID}"/></clipPath>
        </defs>
        <rect x="0" y="0" width="${W}" height="${H}" fill="#2C2A27"/>
        <polygon points="${areaPts}" fill="#F0F0EC" opacity="0.92" clip-path="url(#clipAboveMid)"/>
        <polygon points="${areaPts}" fill="#11100E" opacity="0.95" clip-path="url(#clipBelowMid)"/>
        <line x1="0" y1="${MID}" x2="${W}" y2="${MID}" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
        <polyline points="${curvePts}" fill="none" stroke="#9B9995" stroke-width="1.35"/>
        ${dotsHtml}
        <line x1="${curX}" y1="0" x2="${curX}" y2="${H}" stroke="#81B64C" stroke-width="2"/>
        <line id="evalGraphHoverLine" x1="${this.evalHoverX || 0}" y1="0" x2="${this.evalHoverX || 0}" y2="${H}" stroke="#ffffff" stroke-width="1" stroke-dasharray="2,2" opacity="${this.evalHoverX ? '0.55' : '0'}"/>
      `;
    }

    _renderTimeChart() {
      const hasTimes = this.mainLine.some((n) => typeof n.timeSpentSec === 'number');
      this.dom.timeChartCard.classList.toggle('hidden', !hasTimes);
      if (!hasTimes) return;

      const W = 400, H = 64, MID = 32;
      const n = this.mainLine.length;
      const maxT = Math.max(5, ...this.mainLine.map((m) => m.timeSpentSec || 0));
      const barW = Math.max(2, (W / n) - 1);
      const curPly = this.currentNode ? this.currentNode.ply : 0;

      let wSum = 0, bSum = 0;
      let bars = `<line x1="0" y1="${MID}" x2="${W}" y2="${MID}" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>`;
      for (let i = 0; i < n; i++) {
        const m = this.mainLine[i];
        const t = m.timeSpentSec || 0;
        const isW = (m.ply % 2 === 1);
        if (isW) wSum += t; else bSum += t;
        const bh = Math.max(2, (t / maxT) * (MID - 4));
        const x = (i / n) * W;
        const y = isW ? (MID - bh) : MID;
        const active = (m.ply === curPly);
        const fill = active ? '#81B64C' : (isW ? '#DEDED8' : '#706D69');
        bars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}"/>`;
      }

      this.dom.timeStatsSummary.textContent = `⬜ ${wSum.toFixed(0)}s  ⬛ ${bSum.toFixed(0)}s`;
      this.dom.timeGraphSvg.innerHTML = bars;
    }

    _updateOpeningBanner() {
      const op = this.game.opening ? `${this.game.eco ? this.game.eco + ' • ' : ''}${this.game.opening}` : '—';
      this.dom.openingBannerText.textContent = op;
      this.dom.openingLabelShort.textContent = this.game.opening || '';
    }

    _renderFigurineHtml(san, isWhite) {
      if (!san) return '';
      const ch = san[0];
      const map = { N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
      if (map[ch]) {
        const cls = `${map[ch]}-${isWhite ? 'white' : 'black'}`;
        return `<span class="icon-font-chess ${cls}"></span>${san.slice(1)}`;
      }
      return san;
    }

    _renderMoveList() {
      const container = this.dom.moveListContainer;
      container.innerHTML = '';

      const maxTime = Math.max(1, ...this.mainLine.map((m) => m.timeSpentSec || 0));

      const renderCell = (node, isWhite) => {
        const cell = document.createElement('div');
        cell.className = 'move-cell';
        cell.setAttribute('data-node-id', node.id);
        let badgeHtml = '';
        if (node.analysis && node.analysis.cls && ['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder'].includes(node.analysis.cls)) {
          badgeHtml = `<span class="move-cls-dot">${getClassificationSvg(node.analysis.cls, 14)}</span>`;
        }
        cell.innerHTML = `${badgeHtml}<span>${this._renderFigurineHtml(node.san, isWhite)}</span>`;
        cell.addEventListener('click', () => this.selectNode(node, true));
        return cell;
      };

      const renderVariationChain = (anchorNode) => {
        if (!anchorNode.children || anchorNode.children.length <= 1) return;
        for (let v = 1; v < anchorNode.children.length; v++) {
          const varBox = document.createElement('div');
          varBox.className = 'variation-block';
          let cur = anchorNode.children[v];
          let first = true;
          while (cur) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'var-move-btn';
            btn.setAttribute('data-node-id', cur.id);
            const isW = cur.ply % 2 === 1;
            const num = Math.ceil(cur.ply / 2);
            const prefix = isW ? `${num}. ` : (first ? `${num}... ` : '');
            btn.textContent = prefix + cur.san;
            const target = cur;
            btn.addEventListener('click', () => this.selectNode(target, true));
            varBox.appendChild(btn);
            first = false;
            cur = cur.children && cur.children.length > 0 ? cur.children[0] : null;
          }
          container.appendChild(varBox);
        }
      };

      for (let i = 0; i < this.mainLine.length; i += 2) {
        const wNode = this.mainLine[i];
        const bNode = this.mainLine[i + 1] || null;
        const row = document.createElement('div');
        const moveNum = Math.ceil(wNode.ply / 2);
        row.className = 'move-row ' + (moveNum % 2 === 1 ? 'light-row' : 'dark-row');

        const numEl = document.createElement('span');
        numEl.className = 'move-num';
        numEl.textContent = `${moveNum}.`;
        row.appendChild(numEl);

        row.appendChild(renderCell(wNode, true));

        if (bNode) {
          row.appendChild(renderCell(bNode, false));
        } else {
          row.appendChild(document.createElement('div'));
        }

        // Time bars column
        const timeCol = document.createElement('div');
        timeCol.className = 'move-times-col';
        if (typeof wNode.timeSpentSec === 'number') {
          const wPct = Math.max(4, Math.round((wNode.timeSpentSec / maxTime) * 34));
          timeCol.innerHTML += `<div class="time-bar-item"><span>${wNode.timeSpentSec.toFixed(1)}s</span><span class="time-bar-rect white" style="width:${wPct}px"></span></div>`;
        }
        if (bNode && typeof bNode.timeSpentSec === 'number') {
          const bPct = Math.max(4, Math.round((bNode.timeSpentSec / maxTime) * 34));
          timeCol.innerHTML += `<div class="time-bar-item"><span>${bNode.timeSpentSec.toFixed(1)}s</span><span class="time-bar-rect black" style="width:${bPct}px"></span></div>`;
        }
        row.appendChild(timeCol);

        container.appendChild(row);

        // Side variations branching off wNode's parent (alternative white moves) or wNode (alternative black moves)
        if (wNode.parent) renderVariationChain(wNode.parent);
        if (bNode && bNode.parent) renderVariationChain(bNode.parent);
      }

      if (this.game.result) {
        const resEl = document.createElement('div');
        resEl.className = 'result-row';
        resEl.textContent = this.game.result;
        container.appendChild(resEl);
      }

      this._updateMoveListSelection();
    }

    _updateMoveListSelection() {
      const container = this.dom.moveListContainer;
      container.querySelectorAll('.selected').forEach((el) => el.classList.remove('selected'));
      if (!this.currentNode || this.currentNode.ply === 0) return;
      const el = container.querySelector(`[data-node-id="${this.currentNode.id}"]`);
      if (el) {
        el.classList.add('selected');
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }

    goFirst() {
      if (!this.game) return;
      const play = this.currentNode && this.currentNode.ply > 0 ? 'tick' : false;
      this.selectNode(this.game.root, play, false);
    }

    goPrev() {
      if (!this.currentNode || !this.currentNode.parent) return;
      this.selectNode(this.currentNode.parent, 'tick', true);
    }

    goNext() {
      if (!this.currentNode || !this.currentNode.children || !this.currentNode.children.length) {
        this.stopAutoPlay();
        return false;
      }
      this.selectNode(this.currentNode.children[0], true, true);
      return true;
    }

    goLast() {
      if (!this.mainLine.length) return;
      this.selectNode(this.mainLine[this.mainLine.length - 1], true, false);
    }

    cyclePlaySpeed() {
      this.playSpeedIdx = (this.playSpeedIdx + 1) % PLAY_SPEEDS.length;
      const spd = PLAY_SPEEDS[this.playSpeedIdx];
      this.dom.btnPlaySpeed.textContent = spd.label;
      if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = setInterval(() => {
          if (!this.goNext()) this.stopAutoPlay();
        }, spd.ms);
      }
    }

    toggleAutoPlay() {
      if (this.playTimer) {
        this.stopAutoPlay();
      } else {
        if (!this.currentNode || !this.currentNode.children.length) {
          this.goFirst();
        }
        this.dom.iconPlayPause.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
        const spd = PLAY_SPEEDS[this.playSpeedIdx];
        this.playTimer = setInterval(() => {
          if (!this.goNext()) this.stopAutoPlay();
        }, spd.ms);
      }
    }

    stopAutoPlay() {
      if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = null;
      }
      this.dom.iconPlayPause.innerHTML = '<path d="m20.5 12.8-12.73 8.73c-1.27.9-1.77.63-1.77-.93v-17.27c0-1.53.5-1.8 1.77-.9l12.73 8.77c.83.57.83 1.03 0 1.6z"/>';
    }

    jumpNextKeyMoment() {
      if (!this.reviewSummary || !this.reviewSummary.keyMoments.length) return;
      const curPly = this.currentNode ? this.currentNode.ply : 0;
      const next = this.reviewSummary.keyMoments.find((k) => k.ply > curPly) || this.reviewSummary.keyMoments[0];
      if (next) this.selectNode(next.node, true, true);
    }

    async fetchApiGames() {
      const platform = this.dom.selApiPlatform.value;
      const username = (this.dom.inpApiUsername.value || '').trim();
      if (!username) {
        this.dom.inpApiUsername.focus();
        return;
      }

      const statusEl = this.dom.apiGamesStatus;
      const listEl = this.dom.apiGamesList;
      statusEl.textContent = this.t('apiSearching');
      statusEl.classList.remove('hidden');
      listEl.classList.add('hidden');
      listEl.innerHTML = '';

      try {
        const items = [];
        if (platform === 'chesscom') {
          const archRes = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`);
          if (!archRes.ok) throw new Error('HTTP ' + archRes.status);
          const archData = await archRes.json();
          const archives = archData.archives || [];
          for (let i = archives.length - 1; i >= 0 && items.length < 15; i--) {
            const gRes = await fetch(archives[i]);
            if (!gRes.ok) continue;
            const gData = await gRes.json();
            const games = (gData.games || []).slice().reverse();
            for (const g of games) {
              if (!g.pgn) continue;
              const w = g.white ? `${g.white.username} (${g.white.rating || '?'})` : 'White';
              const b = g.black ? `${g.black.username} (${g.black.rating || '?'})` : 'Black';
              const tc = g.time_class || g.time_control || '';
              items.push({ label: `${w} vs ${b} • ${tc}`, pgn: g.pgn });
              if (items.length >= 15) break;
            }
          }
        } else {
          const url = `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=15&pgnInJson=true&opening=true&clocks=true`;
          const res = await fetch(url, { headers: { Accept: 'application/x-ndjson' } });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const text = await res.text();
          for (const line of text.split('\n')) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            const g = JSON.parse(trimmed);
            if (!g.pgn) continue;
            const wName = (g.players && g.players.white && g.players.white.user && g.players.white.user.name) || 'White';
            const bName = (g.players && g.players.black && g.players.black.user && g.players.black.user.name) || 'Black';
            const wElo = g.players && g.players.white && g.players.white.rating ? ` (${g.players.white.rating})` : '';
            const bElo = g.players && g.players.black && g.players.black.rating ? ` (${g.players.black.rating})` : '';
            items.push({ label: `${wName}${wElo} vs ${bName}${bElo} • ${g.speed || ''}`, pgn: g.pgn });
          }
        }

        if (!items.length) {
          statusEl.textContent = this.t('apiNoGames');
          return;
        }
        statusEl.classList.add('hidden');
        listEl.classList.remove('hidden');
        for (const it of items) {
          const btn = this._createListBtn(it.label, '→', '', () => {
            const parsed = parsePgn(it.pgn);
            this.loadGame(parsed, true, false);
            this.switchTab('review');
            this.showToast(this.t('loadedGameToast'));
          });
          listEl.appendChild(btn);
        }
      } catch (err) {
        console.error(err);
        statusEl.textContent = this.t('apiError');
      }
    }

    _getHistoryList() {
      try {
        const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (e) { return []; }
    }

    _saveToHistory(manualSave) {
      if (!this.game) return;
      const moves = getMainLineNodes(this.game.root);
      if (!moves.length) {
        if (manualSave) this.showToast(this.t('noMovesToSaveToast'));
        return;
      }
      try {
        const pgn = exportAnnotatedPgn(this.game);
        const title = `${this.game.white || 'White'} vs ${this.game.black || 'Black'}`;
        const meta = this.reviewSummary
          ? `${this.reviewSummary.whiteAccuracy.toFixed(0)}% / ${this.reviewSummary.blackAccuracy.toFixed(0)}%`
          : `${Math.ceil(moves.length / 2)} jug. • ${this.game.result || '*'}`;
        const moveKey = moves.slice(0, 12).map((n) => n.san).join(' ');
        const entry = {
          title,
          meta,
          opening: this.game.opening || '',
          moveKey,
          savedAt: Date.now(),
          pgn
        };
        const list = this._getHistoryList().filter((item) => {
          if (!item || !item.pgn) return false;
          if (item.title === entry.title && item.moveKey && item.moveKey === entry.moveKey) return false;
          if (item.title === entry.title && item.pgn === entry.pgn) return false;
          return true;
        });
        list.unshift(entry);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 25)));
        this._renderHistoryList();
        if (manualSave) this.showToast(this.t('gameSavedToast'));
      } catch (e) {
        console.error(e);
      }
    }

    _deleteHistoryItem(index) {
      try {
        const list = this._getHistoryList();
        list.splice(index, 1);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
        this._renderHistoryList();
      } catch (e) {}
    }

    _renderHistoryList() {
      if (!this.dom || !this.dom.historyCard) return;
      const list = this._getHistoryList();
      this.dom.historyCard.classList.remove('hidden');
      if (this.dom.historyEmptyHint) {
        this.dom.historyEmptyHint.classList.toggle('hidden', list.length > 0);
      }
      this.dom.historyGamesList.innerHTML = '';
      list.forEach((item, idx) => {
        if (!item || !item.pgn) return;
        const row = document.createElement('div');
        row.className = 'saved-game-row';
        const btn = this._createListBtn(
          item.title || 'Partida guardada',
          item.meta || '→',
          'var(--brand-green)',
          () => {
            try {
              const parsed = parsePgn(item.pgn);
              const parsedMoves = parsed ? getMainLineNodes(parsed.root) : [];
              if (!parsed || (!parsedMoves.length && parsed.startFen === START_FEN)) {
                this.showToast(this.t('parseErrorToast'));
                return;
              }
              this.loadGame(parsed, true, false);
              this.switchTab('review');
              this.showToast(this.t('loadedGameToast'));
            } catch (err) {
              console.error(err);
              this.showToast(this.t('parseErrorToast'));
            }
          }
        );
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'saved-del-btn';
        delBtn.title = 'Eliminar';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._deleteHistoryItem(idx);
        });
        row.append(btn, delBtn);
        this.dom.historyGamesList.appendChild(row);
      });
    }

    _clearHistory() {
      try { localStorage.removeItem(HISTORY_KEY); } catch (e) {}
      this._renderHistoryList();
      this.showToast(this.t('historyCleared'));
    }

    openLegalModal(tab) {
      this.legalTab = tab === 'credits' ? 'credits' : 'privacy';
      this.dom.tabLegalPrivacy.classList.toggle('active', this.legalTab === 'privacy');
      this.dom.tabLegalCredits.classList.toggle('active', this.legalTab === 'credits');
      this._renderLegalModal(this.legalTab);
      this.dom.legalModal.classList.remove('hidden');
    }

    closeLegalModal() {
      if (this.dom.legalModal) this.dom.legalModal.classList.add('hidden');
    }

    _renderLegalModal(tab) {
      const es = this.lang !== 'en';
      const body = this.dom.legalModalBody;
      if (!body) return;

      if (tab === 'privacy') {
        body.innerHTML = es ? `
          <div class="legal-section">
            <h4>Procesamiento 100% Local-First</h4>
            <p>Esta aplicación analiza tus partidas íntegramente en tu navegador mediante Web Workers (<b>Stockfish WASM</b> o el <b>Motor Local Pro</b>). Tus partidas, PGN, FEN y comentarios tácticos nunca se suben ni se almacenan en servidores propios.</p>
          </div>
          <div class="legal-section">
            <h4>Almacenamiento en tu dispositivo</h4>
            <ul>
              <li><b>Preferencias visuales y de audio</b> (<code>chessAnalyzerPrefs_v1</code>): tema del tablero, piezas, idioma, volumen y estilo de sonido en <code>localStorage</code>.</li>
              <li><b>Historial reciente de partidas</b> (<code>chessAnalyzerHistory_v1</code>): últimas partidas revisadas guardadas localmente en tu navegador para reabrirlas sin conexión.</li>
              <li><b>Sin cookies ni rastreo:</b> no se utilizan cookies publicitarias, Google Analytics ni telemetría.</li>
            </ul>
          </div>
          <div class="legal-section">
            <h4>Conexiones externas opcionales</h4>
            <ul>
              <li><b>CDN de Stockfish:</b> para descargar el binario WebAssembly de Stockfish desde <code>cdn.jsdelivr.net</code> o <code>cdnjs.cloudflare.com</code> (si estás sin conexión, se usa el motor integrado offline).</li>
              <li><b>APIs públicas (solo bajo petición tuya):</b> al buscar un usuario en la pestaña Importar, tu navegador consulta directamente las APIs públicas de solo lectura de <b>Chess.com</b> (<code>api.chess.com</code>) o <b>Lichess</b> (<code>lichess.org</code>).</li>
            </ul>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="mini-btn" id="btnClearAllLocalData">Borrar preferencias e historial local</button>
          </div>
        ` : `
          <div class="legal-section">
            <h4>100% Local-First Processing</h4>
            <p>All game analysis runs directly in your browser using Web Workers (<b>Stockfish WASM</b> or the built-in <b>Local Pro Engine</b>). Your games, PGNs, FENs, and annotations are never uploaded to or stored on any private backend server.</p>
          </div>
          <div class="legal-section">
            <h4>Local Device Storage</h4>
            <ul>
              <li><b>UI & Audio Preferences</b> (<code>chessAnalyzerPrefs_v1</code>): board theme, pieces, language, sound pack, and volume saved in <code>localStorage</code>.</li>
              <li><b>Recent Game History</b> (<code>chessAnalyzerHistory_v1</code>): recently reviewed games stored locally for quick offline reopening.</li>
              <li><b>Zero tracking or cookies:</b> no analytics, telemetry, or advertising cookies are used.</li>
            </ul>
          </div>
          <div class="legal-section">
            <h4>Optional External Connections</h4>
            <ul>
              <li><b>Stockfish CDN:</b> loads the Stockfish WebAssembly engine from <code>cdn.jsdelivr.net</code> or <code>cdnjs.cloudflare.com</code> (falls back to the built-in offline engine when offline).</li>
              <li><b>Public Read-Only APIs (user-initiated only):</b> when you search a username in the Import tab, your browser directly queries the public APIs of <b>Chess.com</b> (<code>api.chess.com</code>) or <b>Lichess</b> (<code>lichess.org</code>).</li>
            </ul>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="mini-btn" id="btnClearAllLocalData">Clear local preferences & history</button>
          </div>
        `;
      } else {
        body.innerHTML = es ? `
          <div class="legal-section">
            <h4>Stockfish — Motor de Ajedrez (GPL v3.0)</h4>
            <p>Motor de análisis impulsado por <b>The Stockfish Developers</b> (fundadores: Tord Romstad, Marco Costalba, Joona Kiiski y Gary Linscott; autores de NNUE: Yu Nasu, Motohiro Isozaki y Hisayori Noda).</p>
            <p style="margin-top:6px;"><a class="legal-link" href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noopener noreferrer">github.com/official-stockfish/Stockfish</a></p>
          </div>
          <div class="legal-section">
            <h4>Chess Analyzer Pro — Inspiración Local-First (GPL v3.0)</h4>
            <p>Flujo de revisión offline, clasificación de jugadas, exportación e importación multi-fuente inspirados en <b>Chess Analyzer Pro</b> de <b>Utkarsh Tiwari (@imutkarsht)</b>.</p>
            <p style="margin-top:6px;"><a class="legal-link" href="https://github.com/imutkarsht/Chess_analyzer/" target="_blank" rel="noopener noreferrer">github.com/imutkarsht/Chess_analyzer</a></p>
          </div>
          <div class="legal-section">
            <h4>Comunidad Open Source (Chess Analysis)</h4>
            <p>Arquitectura WebAssembly en navegador, modo práctica de errores, historial local y métricas de precisión inspiradas en proyectos abiertos como <b>WintrChess</b> (<code>WintrCat/wintrchess</code>), <b>Chesskit</b> (<code>GuillaumeSD/Chesskit</code>) y <b>mco-gh/analyze</b>.</p>
            <p style="margin-top:6px;"><a class="legal-link" href="https://github.com/topics/chess-analysis" target="_blank" rel="noopener noreferrer">github.com/topics/chess-analysis</a></p>
          </div>
          <div class="legal-section">
            <h4>Cita a Chess.com y Lichess.org</h4>
            <p><b>Chess.com</b> (<a class="legal-link" href="https://www.chess.com" target="_blank" rel="noopener noreferrer">chess.com</a>): diseño visual de revisión de partidas, compatibilidad con archivos <code>.html</code> guardados de Chess.com y acceso a partidas públicas mediante su API pública. Esta es una herramienta independiente y <b>no está afiliada, patrocinada ni respaldada oficialmente por Chess.com</b>.</p>
            <p style="margin-top:6px;"><b>Lichess.org</b> (<a class="legal-link" href="https://lichess.org" target="_blank" rel="noopener noreferrer">lichess.org</a>): modelo matemático abierto de probabilidad de victoria, volatilidad y ACPL, además de importación vía su API pública.</p>
          </div>
        ` : `
          <div class="legal-section">
            <h4>Stockfish — Chess Engine (GPL v3.0)</h4>
            <p>Analysis engine powered by <b>The Stockfish Developers</b> (founders: Tord Romstad, Marco Costalba, Joona Kiiski, Gary Linscott; NNUE authors: Yu Nasu, Motohiro Isozaki, Hisayori Noda).</p>
            <p style="margin-top:6px;"><a class="legal-link" href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noopener noreferrer">github.com/official-stockfish/Stockfish</a></p>
          </div>
          <div class="legal-section">
            <h4>Chess Analyzer Pro — Local-First Inspiration (GPL v3.0)</h4>
            <p>Offline game review workflow, move classifications, and multi-source importing inspired by <b>Chess Analyzer Pro</b> by <b>Utkarsh Tiwari (@imutkarsht)</b>.</p>
            <p style="margin-top:6px;"><a class="legal-link" href="https://github.com/imutkarsht/Chess_analyzer/" target="_blank" rel="noopener noreferrer">github.com/imutkarsht/Chess_analyzer</a></p>
          </div>
          <div class="legal-section">
            <h4>Open Source Chess Analysis Community</h4>
            <p>Client-side WebAssembly architecture, mistake retry drills, local history, and accuracy metrics inspired by open-source projects such as <b>WintrChess</b> (<code>WintrCat/wintrchess</code>), <b>Chesskit</b> (<code>GuillaumeSD/Chesskit</code>), and <b>mco-gh/analyze</b>.</p>
            <p style="margin-top:6px;"><a class="legal-link" href="https://github.com/topics/chess-analysis" target="_blank" rel="noopener noreferrer">github.com/topics/chess-analysis</a></p>
          </div>
          <div class="legal-section">
            <h4>Attribution to Chess.com & Lichess.org</h4>
            <p><b>Chess.com</b> (<a class="legal-link" href="https://www.chess.com" target="_blank" rel="noopener noreferrer">chess.com</a>): game review UI inspiration, saved Chess.com <code>.html</code> file compatibility, and public game archive retrieval via the public API. This independent project is <b>not affiliated with, sponsored, or endorsed by Chess.com</b>.</p>
            <p style="margin-top:6px;"><b>Lichess.org</b> (<a class="legal-link" href="https://lichess.org" target="_blank" rel="noopener noreferrer">lichess.org</a>): open win-probability, volatility, and ACPL math, plus public game API import.</p>
          </div>
        `;
      }

      const clearBtn = document.getElementById('btnClearAllLocalData');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          try {
            localStorage.removeItem(PREFS_KEY);
            localStorage.removeItem(HISTORY_KEY);
          } catch (e) {}
          this._renderHistoryList();
          this.showToast(this.t('localDataCleared'));
        });
      }
    }

    _copyText(text, toastLabel) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => this.showToast(toastLabel)).catch(() => this._fallbackCopy(text, toastLabel));
      } else {
        this._fallbackCopy(text, toastLabel);
      }
    }

    _fallbackCopy(text, toastLabel) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      this.showToast(toastLabel);
    }

    showToast(msg) {
      const el = this.dom.toastMsg;
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    global.app = new GameAnalyzerApp();
  });
})(window);
