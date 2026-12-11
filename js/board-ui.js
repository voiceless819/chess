/**
 * board-ui.js
 * Interactive Chess.com-styled 8x8 Board with Neo piece sprites, drag & drop,
 * click-to-move, promotion modal, SVG best-move & user arrows, square badges,
 * checkmate/winner badges, coordinates, and Web Audio sound synthesis.
 */
(function (global) {
  'use strict';

  const SVG_PIECES = {
    wp: '<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linecap="round"/></svg>',
    wn: '<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#fff"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#fff"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#000"/></g></svg>',
    wb: '<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#fff" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke-linejoin="miter"/></g></svg>',
    wr: '<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" stroke-linecap="butt"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none" stroke-linejoin="miter"/></g></svg>',
    wq: '<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM24.5 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g></svg>',
    wk: '<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#fff" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#fff"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>',
    bp: '<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" stroke="#000" stroke-width="1.5" stroke-linecap="round"/></svg>',
    bn: '<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#000"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#000"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#ececec" stroke="#ececec"/><path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z" fill="#ececec" stroke="none"/></g></svg>',
    bb: '<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#000" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#ececec" stroke-linejoin="miter"/></g></svg>',
    br: '<svg viewBox="0 0 45 45"><g fill="#000" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z" stroke-linecap="butt"/><path d="M14 29.5v-13h17v13H14z" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z" stroke-linecap="butt"/><path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="#ececec" stroke-width="1" stroke-linejoin="miter"/></g></svg>',
    bq: '<svg viewBox="0 0 45 45"><g fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#000" stroke="none"><circle cx="6" cy="12" r="2.75"/><circle cx="14" cy="9" r="2.75"/><circle cx="22.5" cy="8" r="2.75"/><circle cx="31" cy="9" r="2.75"/><circle cx="39" cy="12" r="2.75"/></g><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke-linecap="butt"/><path d="M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0M10.5 37.5a35 35 1 0 0 24 0" fill="none" stroke="#ececec"/></g></svg>',
    bk: '<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#000" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#000"/><path d="M20 8h5" stroke-linejoin="miter"/><path d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9" stroke="#ececec"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#ececec"/></g></svg>'
  };

  // Extracted Chess.com Mate & Winner SVGs from HTML
  const MATE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 19" width="70%" height="70%"><path fill="#fff" d="m 9.9742023,6.6728298 2.42e-5,-2.42e-5 -0.00213,-0.00204 C 9.7700909,6.4784115 9.5898002,6.3078138 9.4249699,6.1860933 9.2615451,6.0654149 9.0947034,5.9782259 8.9192108,5.9782259 c -0.25168,0 -0.4344667,0.1056058 -0.549814,0.2695152 -0.1111793,0.1579967 -0.1529321,0.3598302 -0.1529321,0.5495475 0,0.3631985 0.1493457,0.7186669 0.3948949,1.0255973 l 0.036373,0.045485 h 0.058231 1.8222934 0.121163 V 7.7472074 c 0,-0.062738 0.0045,-0.1263489 0.0094,-0.192189 l 6.79e-4,-0.00921 c 0.0046,-0.061284 0.0093,-0.1257673 0.0093,-0.1863246 V 7.30329 l -0.04289,-0.0363 C 10.37581,7.055366 10.165155,6.8638071 9.9742023,6.6728298 Z M 8.7059637,10.223781 h -0.058231 l -0.036373,0.04546 c -0.2455492,0.306954 -0.3948949,0.662399 -0.3948949,1.025621 0,0.189718 0.041753,0.391551 0.1529321,0.549524 0.1153473,0.163909 0.298134,0.269539 0.549814,0.269539 0.1754926,0 0.3423343,-0.08719 0.5057591,-0.207867 0.1648303,-0.121721 0.345121,-0.292319 0.5471241,-0.484677 l 2.43e-5,2.4e-5 0.00208,-0.0021 c 0.1909566,-0.19096 0.4016116,-0.382519 0.6517156,-0.594143 l 0.04289,-0.0363 v -0.0562 c 0,-0.06056 -0.0048,-0.125041 -0.0093,-0.186349 l -6.79e-4,-0.0092 c -0.0049,-0.06584 -0.0094,-0.12945 -0.0094,-0.192188 V 10.223781 H 10.528257 Z M 14.663966,4.902295 h 0.208401 v 0.2084006 9.93e-5 l 0.0065,7.8706591 v 9.7e-5 0.208304 H 14.670436 14.55412 c -0.512351,0 -0.925154,-0.0027 -1.261842,-0.179928 l -0.0024,-0.0013 -0.0024,-0.0011 c -0.294717,-0.138683 -0.506995,-0.38084 -0.634046,-0.780096 l -0.04771,-0.149976 -0.132794,0.0845 c -0.389055,0.247585 -0.730662,0.573344 -1.056979,0.884515 -0.04173,0.03979 -0.08319,0.07931 -0.124459,0.118425 l -2.4e-5,-2.4e-5 -0.0023,0.0023 -0.02246,0.02249 c -0.696009,0.69613 -1.3763643,1.376606 -2.4702007,1.376606 -1.5837231,0 -2.7092072,-1.111695 -2.7092072,-2.631662 0,-0.757682 0.1705492,-1.383417 0.3033682,-1.762875 L 6.435997,10.042013 6.3016271,10.013224 5.7588163,9.8969076 5.6122817,9.8655021 v 0.1498789 0.770597 H 5.4038811 4.2794826 4.0904681 V 9.9378365 9.8166734 H 3.969305 3.3101776 3.1211632 V 9.6082728 8.4838791 8.2754786 H 3.3101776 3.969305 4.0904681 V 8.1543154 7.3061736 H 4.2794826 5.4038811 5.6122817 V 8.076771 8.2255594 L 5.7579924,8.195414 6.32018 8.079169 6.4472924,8.052882 6.4046109,7.9301751 C 6.2699235,7.5429508 6.0913163,6.8919168 6.0913163,6.122026 c 0,-1.5227503 1.1251695,-2.6336694 2.7092072,-2.6336694 1.0749317,0 1.7495735,0.6873129 2.4359995,1.3867641 l 0.03651,0.037218 0.0023,0.00229 -2.4e-5,2.42e-5 c 0.04101,0.038909 0.08253,0.078556 0.124459,0.1184245 0.326317,0.3111709 0.667924,0.63693 1.056979,0.8845156 l 0.132794,0.084499 0.04771,-0.1499754 c 0.127051,-0.3992567 0.339329,-0.641413 0.634046,-0.7800968 l 0.0024,-0.00112 0.0024,-0.00127 c 0.336688,-0.1772202 0.749491,-0.1799282 1.261842,-0.1799282 h 0.116317 z"/></svg>`;
  const WINNER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 19" width="70%" height="70%"><path fill="#fff" transform="matrix(0.25173118,0,0,0.25173118,2.8497971,2.8741344)" d="m 24.4334,39.6517 c 15.9034,0 22.8584,-4.7017 22.8584,-4.7017 l 0.975,-23.6167 c 0,-2.16663 -1.495,-2.79497 -3.25,-1.4083 L 34.1834,17.53 26.6868,2.66667 C 26.0151,0.911667 25.1484,0.5 24.5201,0.5 23.8918,0.5 22.9384,0.955 22.3534,2.66667 L 14.6834,17.53 3.85008,9.925 C 2.09508,8.53833 0.513416,9.16667 0.600083,11.3333 L 1.57508,34.95 c 0,0 6.955,4.55 22.85832,4.7017 z"/></svg>`;

  class SoundManager {
    constructor() {
      this.enabled = true;
      this.volume = 0.85;
      this.pack = 'wood'; // 'wood' | 'marble' | 'digital'
      this.ctx = null;
      this.noiseBuf = null;
      this._bindUnlock();
    }
    _bindUnlock() {
      const unlock = () => {
        if (!this.enabled) return;
        const ctx = this._getCtx(true);
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
      };
      document.addEventListener('pointerdown', unlock, { once: true, passive: true });
      document.addEventListener('keydown', unlock, { once: true, passive: true });
    }
    setVolume(val) {
      const v = Number(val);
      if (!isNaN(v)) this.volume = Math.max(0, Math.min(1, v));
    }
    setPack(pack) {
      if (pack === 'wood' || pack === 'marble' || pack === 'digital') {
        this.pack = pack;
      }
    }
    _getCtx(allowSilent) {
      if (!this.enabled && !allowSilent) return null;
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this.noiseBuf) {
        const len = Math.floor(this.ctx.sampleRate * 0.10);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.14));
        }
        this.noiseBuf = buf;
      }
      return this.ctx;
    }
    play(type, pan) {
      if (!this.enabled || this.volume <= 0.01) return;
      const ctx = this._getCtx(false);
      if (!ctx) return;
      const now = ctx.currentTime;
      const master = this.volume;

      const makeOut = () => {
        const g = ctx.createGain();
        g.gain.setValueAtTime(master, now);
        if (typeof ctx.createStereoPanner === 'function' && typeof pan === 'number' && Math.abs(pan) > 0.01) {
          const p = ctx.createStereoPanner();
          p.pan.setValueAtTime(Math.max(-0.5, Math.min(0.5, pan)), now);
          g.connect(p);
          p.connect(ctx.destination);
        } else {
          g.connect(ctx.destination);
        }
        return g;
      };
      const out = makeOut();

      const woodTap = (bodyFreq, snapFreq, vol, delay, durScale) => {
        const t = now + (delay || 0);
        const ds = durScale || 1;
        const jitter = 0.96 + Math.random() * 0.08;
        const packPitch = this.pack === 'marble' ? 1.55 : (this.pack === 'digital' ? 1.25 : 1.0);
        const bf = bodyFreq * jitter * packPitch;
        const sf = snapFreq * jitter * (this.pack === 'marble' ? 1.45 : 1.0);

        if (this.pack !== 'digital' && this.noiseBuf) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuf;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(sf, t);
          filter.Q.setValueAtTime(this.pack === 'marble' ? 3.8 : 2.1, t);
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(Math.max(0.001, vol * 1.15), t);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.036 * ds);
          src.connect(filter);
          filter.connect(ng);
          ng.connect(out);
          src.start(t);
        }

        // Primary board thud resonance
        const osc1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        osc1.type = this.pack === 'digital' ? 'triangle' : 'sine';
        osc1.frequency.setValueAtTime(bf, t);
        osc1.frequency.exponentialRampToValueAtTime(Math.max(48, bf * 0.38), t + 0.062 * ds);
        g1.gain.setValueAtTime(Math.max(0.001, vol * 0.92), t);
        g1.gain.exponentialRampToValueAtTime(0.001, t + 0.068 * ds);
        osc1.connect(g1);
        g1.connect(out);
        osc1.start(t);
        osc1.stop(t + 0.075 * ds);

        // Secondary wooden harmonic formant
        const osc2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(bf * (this.pack === 'marble' ? 2.85 : 2.25), t);
        osc2.frequency.exponentialRampToValueAtTime(Math.max(90, bf * 1.1), t + 0.032 * ds);
        g2.gain.setValueAtTime(Math.max(0.001, vol * 0.42), t);
        g2.gain.exponentialRampToValueAtTime(0.001, t + 0.036 * ds);
        osc2.connect(g2);
        g2.connect(out);
        osc2.start(t);
        osc2.stop(t + 0.042 * ds);
      };

      const tone = (freqStart, freqEnd, dur, vol, delay, wave) => {
        const t = now + (delay || 0);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(freqStart, t);
        if (freqEnd && freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
        }
        g.gain.setValueAtTime(Math.max(0.001, vol), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + dur + 0.015);
      };

      if (type === 'move') {
        woodTap(185, 1180, 0.52, 0, 1);
      } else if (type === 'tick') {
        woodTap(145, 920, 0.28, 0, 0.72);
      } else if (type === 'capture') {
        woodTap(255, 1950, 0.62, 0, 1.05);
        woodTap(140, 880, 0.38, 0.028, 0.9);
      } else if (type === 'castle') {
        woodTap(178, 1150, 0.48, 0, 0.95);
        woodTap(208, 1340, 0.50, 0.09, 1.0);
      } else if (type === 'promote') {
        woodTap(200, 1450, 0.46, 0, 1);
        tone(523.25, 523.25, 0.11, 0.14, 0.01, 'triangle');
        tone(659.25, 659.25, 0.11, 0.14, 0.06, 'triangle');
        tone(783.99, 783.99, 0.14, 0.15, 0.11, 'triangle');
        tone(1046.5, 1046.5, 0.22, 0.16, 0.16, 'sine');
      } else if (type === 'check') {
        woodTap(195, 1380, 0.48, 0, 1);
        tone(784, 740, 0.17, 0.18, 0.01, 'sine');
        tone(1174, 1110, 0.14, 0.11, 0.015, 'sine');
      } else if (type === 'illegal') {
        tone(115, 72, 0.11, 0.22, 0, 'sawtooth');
      } else if (type === 'draw') {
        woodTap(170, 1050, 0.38, 0, 1);
        tone(392.0, 392.0, 0.16, 0.12, 0.02, 'triangle');
        tone(587.33, 587.33, 0.22, 0.12, 0.11, 'triangle');
      } else if (type === 'end') {
        woodTap(190, 1280, 0.42, 0, 1);
        tone(523.25, 523.25, 0.18, 0.14, 0.02, 'triangle');
        tone(659.25, 659.25, 0.18, 0.14, 0.09, 'triangle');
        tone(783.99, 783.99, 0.22, 0.15, 0.16, 'triangle');
        tone(1046.5, 1046.5, 0.30, 0.16, 0.23, 'sine');
      } else if (type === 'brilliant' || type === 'retrySuccess') {
        tone(587.33, 587.33, 0.11, 0.15, 0, 'sine');
        tone(880.0, 880.0, 0.20, 0.17, 0.08, 'sine');
        tone(1174.66, 1174.66, 0.24, 0.12, 0.15, 'sine');
      } else if (type === 'retryFail') {
        tone(300, 195, 0.18, 0.16, 0, 'triangle');
      }
    }
  }

  class ChessBoardUI {
    constructor(containerEl, options) {
      this.container = containerEl;
      this.onMovePlayed = options.onMovePlayed || (() => {});
      this.onWheelStep = options.onWheelStep || null;
      this._lastWheelTs = 0;
      this.flipped = false;
      this.boardTheme = 'green';
      this.pieceTheme = 'neo';
      this.showBestArrow = true;
      this.showThreatArrow = true;
      this.showBadges = true;
      this.showCoords = true;
      this.hideAnalysisOverlays = false;

      this.sound = new SoundManager();
      this.fen = global.ChessCore.START_FEN;
      this.board = new global.ChessCore.ChessBoard(this.fen);
      this.lastMove = null; // { from, to }
      this.bestMoveUci = null;
      this.threatMoveUci = null;
      this.playedBadge = null; // { sq, cls }
      this.animateSlide = null; // { from, to }
      this.selectedSq = -1;
      this.legalTargets = [];
      this.userHighlights = new Map(); // sq -> color
      this.userArrows = []; // { from, to, color }
      this.rightDragFrom = -1;

      this.dragState = null;
      this.pendingPromo = null;

      this._buildDom();
      this._bindEvents();
      this.render();
    }

    _buildDom() {
      this.container.innerHTML = '';
      this.boardEl = document.createElement('div');
      this.boardEl.className = 'analyzer-board theme-green';

      this.gridLayer = document.createElement('div');
      this.gridLayer.className = 'board-grid-layer';

      this.highlightLayer = document.createElement('div');
      this.highlightLayer.className = 'board-highlight-layer';

      this.coordLayer = document.createElement('div');
      this.coordLayer.className = 'board-coord-layer';

      this.hintLayer = document.createElement('div');
      this.hintLayer.className = 'board-hint-layer';

      this.pieceLayer = document.createElement('div');
      this.pieceLayer.className = 'board-piece-layer';

      this.badgeLayer = document.createElement('div');
      this.badgeLayer.className = 'board-badge-layer';

      this.arrowSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.arrowSvg.setAttribute('class', 'board-arrow-svg');
      this.arrowSvg.setAttribute('viewBox', '0 0 100 100');

      this.promoModal = document.createElement('div');
      this.promoModal.className = 'board-promo-modal hidden';

      this.boardEl.append(
        this.gridLayer,
        this.highlightLayer,
        this.coordLayer,
        this.hintLayer,
        this.pieceLayer,
        this.arrowSvg,
        this.badgeLayer,
        this.promoModal
      );
      this.container.appendChild(this.boardEl);
    }

    _sqToVisual(sq) {
      const r = sq >> 4, f = sq & 7;
      const vr = this.flipped ? r : 7 - r;
      const vc = this.flipped ? 7 - f : f;
      return { vr, vc };
    }

    _clientToSq(clientX, clientY) {
      const rect = this.boardEl.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return -1;
      const vc = Math.floor(((clientX - rect.left) / rect.width) * 8);
      const vr = Math.floor(((clientY - rect.top) / rect.height) * 8);
      if (vc < 0 || vc > 7 || vr < 0 || vr > 7) return -1;
      const r = this.flipped ? vr : 7 - vr;
      const f = this.flipped ? 7 - vc : vc;
      return (r << 4) | f;
    }

    _bindEvents() {
      this.boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

      this.boardEl.addEventListener('pointerdown', (e) => {
        if (this.pendingPromo) return;
        const sq = this._clientToSq(e.clientX, e.clientY);
        if (sq === -1) return;

        // Right-click annotations
        if (e.button === 2) {
          this.rightDragFrom = sq;
          this.rightDragColor = e.shiftKey ? '#5b9bd5' : (e.ctrlKey ? '#81B64C' : (e.altKey ? '#f7c631' : '#eb6150'));
          return;
        }
        if (e.button !== 0) return;

        // Clear user drawings on left click
        if (this.userHighlights.size > 0 || this.userArrows.length > 0) {
          this.userHighlights.clear();
          this.userArrows = [];
          this._renderHighlights();
          this._renderArrows();
        }

        // If a piece is already selected and clicked sq is a legal destination -> move!
        if (this.selectedSq !== -1 && this.legalTargets.some((m) => ((m >>> 7) & 0x7f) === sq)) {
          this._attemptMove(this.selectedSq, sq);
          return;
        }

        const p = this.board.board[sq];
        if (p && (p & 8) === this.board.turn) {
          this.selectedSq = sq;
          this._computeLegalTargetsFor(sq);
          this._renderHighlights();
          this._renderHints();

          // Start pointer drag
          const pieceEl = this.pieceLayer.querySelector(`[data-sq="${sq}"]`);
          if (pieceEl) {
            const rect = this.boardEl.getBoundingClientRect();
            const sqSize = rect.width / 8;
            pieceEl.classList.add('dragging');
            pieceEl.style.transition = 'none';
            pieceEl.style.zIndex = '50';
            this.dragState = {
              fromSq: sq,
              el: pieceEl,
              rect,
              sqSize,
              startX: e.clientX,
              startY: e.clientY,
              moved: false
            };
            this._updateDragPosition(e.clientX, e.clientY);
            this.boardEl.setPointerCapture(e.pointerId);
          }
        } else {
          this.selectedSq = -1;
          this.legalTargets = [];
          this._renderHighlights();
          this._renderHints();
        }
      });

      this.boardEl.addEventListener('pointermove', (e) => {
        if (!this.dragState) return;
        const dx = e.clientX - this.dragState.startX;
        const dy = e.clientY - this.dragState.startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) this.dragState.moved = true;
        this._updateDragPosition(e.clientX, e.clientY);
      });

      this.boardEl.addEventListener('pointerup', (e) => {
        if (e.button === 2 && this.rightDragFrom !== -1) {
          const toSq = this._clientToSq(e.clientX, e.clientY);
          const fromSq = this.rightDragFrom;
          const color = this.rightDragColor;
          this.rightDragFrom = -1;
          if (toSq !== -1) {
            if (toSq === fromSq) {
              if (this.userHighlights.get(fromSq) === color) this.userHighlights.delete(fromSq);
              else this.userHighlights.set(fromSq, color);
              this._renderHighlights();
            } else {
              const idx = this.userArrows.findIndex((a) => a.from === fromSq && a.to === toSq && a.color === color);
              if (idx >= 0) this.userArrows.splice(idx, 1);
              else this.userArrows.push({ from: fromSq, to: toSq, color });
              this._renderArrows();
            }
          }
          return;
        }

        if (!this.dragState) return;
        const st = this.dragState;
        this.dragState = null;
        if (this.boardEl.hasPointerCapture(e.pointerId)) {
          this.boardEl.releasePointerCapture(e.pointerId);
        }
        st.el.classList.remove('dragging');
        st.el.style.zIndex = '';
        st.el.style.transition = '';

        const dropSq = this._clientToSq(e.clientX, e.clientY);
        if (st.moved && dropSq !== -1 && dropSq !== st.fromSq &&
            this.legalTargets.some((m) => ((m >>> 7) & 0x7f) === dropSq)) {
          this._attemptMove(st.fromSq, dropSq);
        } else {
          if (st.moved && dropSq !== -1 && dropSq !== st.fromSq) {
            this.sound.play('illegal');
          }
          // Snap back cleanly; if it wasn't moved, keep selectedSq active for click-to-move
          this._renderPieces();
        }
      });

      this.boardEl.addEventListener('wheel', (e) => {
        if (!this.onWheelStep || this.pendingPromo) return;
        e.preventDefault();
        const now = performance.now();
        if (now - this._lastWheelTs < 75) return;
        this._lastWheelTs = now;
        if (e.deltaY > 0) this.onWheelStep(1);
        else if (e.deltaY < 0) this.onWheelStep(-1);
      }, { passive: false });
    }

    _updateDragPosition(clientX, clientY) {
      if (!this.dragState) return;
      const { el, rect, sqSize } = this.dragState;
      const x = clientX - rect.left - sqSize / 2;
      const y = clientY - rect.top - sqSize / 2;
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.08)`;
    }

    _computeLegalTargetsFor(sq) {
      const all = this.board.getLegalMoves();
      this.legalTargets = all.filter((m) => (m & 0x7f) === sq);
    }

    _attemptMove(fromSq, toSq) {
      const matching = this.legalTargets.filter((m) => ((m >>> 7) & 0x7f) === toSq);
      if (!matching.length) {
        this.selectedSq = -1;
        this.legalTargets = [];
        this.render();
        return;
      }
      if (matching.length > 1) {
        // Promotion choice needed!
        this._showPromotionModal(fromSq, toSq, matching);
        return;
      }
      this._commitMove(matching[0]);
    }

    _showPromotionModal(fromSq, toSq, moves) {
      this.pendingPromo = { fromSq, toSq, moves };
      const { vc, vr } = this._sqToVisual(toSq);
      const isWhite = this.board.turn === global.ChessCore.WHITE;
      const colorPrefix = isWhite ? 'w' : 'b';
      const order = [5, 4, 3, 2]; // Q, R, B, N
      const letters = { 5: 'q', 4: 'r', 3: 'b', 2: 'n' };

      this.promoModal.innerHTML = '';
      this.promoModal.style.left = (vc * 12.5) + '%';
      this.promoModal.style.top = vr <= 3 ? (vr * 12.5) + '%' : 'auto';
      this.promoModal.style.bottom = vr > 3 ? ((7 - vr) * 12.5) + '%' : 'auto';

      order.forEach((pt) => {
        const mv = moves.find((m) => ((m >>> 18) & 0xf) === pt);
        if (!mv) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'promo-option-btn';
        const code = colorPrefix + letters[pt];
        if (this.pieceTheme === 'neo') {
          btn.style.backgroundImage = `url('assets/pieces/${code}.png')`;
        } else {
          btn.innerHTML = SVG_PIECES[code];
        }
        btn.onclick = (e) => {
          e.stopPropagation();
          this.pendingPromo = null;
          this.promoModal.classList.add('hidden');
          this._commitMove(mv);
        };
        this.promoModal.appendChild(btn);
      });

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'promo-cancel-btn';
      cancelBtn.textContent = '×';
      cancelBtn.onclick = (e) => {
        e.stopPropagation();
        this.pendingPromo = null;
        this.promoModal.classList.add('hidden');
        this.selectedSq = -1;
        this.legalTargets = [];
        this.render();
      };
      this.promoModal.appendChild(cancelBtn);
      this.promoModal.classList.remove('hidden');
    }

    _commitMove(moveInt) {
      const uci = global.ChessCore.moveToUci(moveInt);
      this.selectedSq = -1;
      this.legalTargets = [];
      this.onMovePlayed(uci);
    }

    setState({ fen, lastMove, bestMoveUci, threatMoveUci, playedBadge, playSound, animate, hideOverlays }) {
      this.fen = fen;
      this.board.loadFen(fen);
      this.lastMove = lastMove || null;
      this.bestMoveUci = bestMoveUci || null;
      this.threatMoveUci = threatMoveUci || null;
      this.playedBadge = playedBadge || null;
      this.hideAnalysisOverlays = !!hideOverlays;
      this.animateSlide = (animate && lastMove) ? { from: lastMove.from, to: lastMove.to } : null;
      this.selectedSq = -1;
      this.legalTargets = [];
      this.pendingPromo = null;
      this.promoModal.classList.add('hidden');
      this.userHighlights.clear();
      this.userArrows = [];

      if (playSound) {
        let pan = 0;
        if (lastMove && lastMove.to >= 0) {
          const vis = this._sqToVisual(lastMove.to);
          pan = ((vis.vc - 3.5) / 3.5) * 0.35;
        }
        if (playSound === 'tick') this.sound.play('tick', pan);
        else if (this.board.isCheckmate()) this.sound.play('end', pan);
        else if (this.board.isStalemate()) this.sound.play('draw', pan);
        else if (this.board.isInCheck()) this.sound.play('check', pan);
        else if (playSound === 'promote') this.sound.play('promote', pan);
        else if (playSound === 'castle') this.sound.play('castle', pan);
        else if (playSound === 'capture') this.sound.play('capture', pan);
        else this.sound.play('move', pan);
      }

      this.render();
      this.animateSlide = null;
    }

    setBestArrow(uci) {
      this.bestMoveUci = uci || null;
      this._renderArrows();
    }

    setThreatArrow(uci) {
      this.threatMoveUci = uci || null;
      this._renderArrows();
    }

    setShowThreatArrow(val) {
      this.showThreatArrow = !!val;
      this._renderArrows();
    }

    setFlipped(flipped) {
      const next = !!flipped;
      const changed = next !== this.flipped;
      this.flipped = next;
      this.boardEl.classList.toggle('flipped', this.flipped);
      if (changed) {
        this.boardEl.classList.remove('board-flip-anim');
        void this.boardEl.offsetWidth;
        this.boardEl.classList.add('board-flip-anim');
        clearTimeout(this._flipAnimTimer);
        this._flipAnimTimer = setTimeout(() => {
          this.boardEl.classList.remove('board-flip-anim');
        }, 240);
      }
      this.render();
    }

    setBoardTheme(theme) {
      this.boardTheme = theme;
      this.boardEl.className = `analyzer-board theme-${theme}${this.flipped ? ' flipped' : ''}`;
      this.render();
    }

    setPieceTheme(theme) {
      this.pieceTheme = theme;
      this._renderPieces();
    }

    setShowBestArrow(val) {
      this.showBestArrow = !!val;
      this._renderArrows();
    }

    setShowBadges(val) {
      this.showBadges = !!val;
      this._renderBadges();
    }

    setShowCoords(val) {
      this.showCoords = !!val;
      this._renderCoords();
    }

    render() {
      this._renderGrid();
      this._renderCoords();
      this._renderHighlights();
      this._renderHints();
      this._renderPieces();
      this._renderArrows();
      this._renderBadges();
    }

    _renderGrid() {
      if (this.boardTheme === 'green') {
        this.gridLayer.innerHTML = '';
        return;
      }
      if (this.gridLayer.childElementCount === 64) return;
      const frag = document.createDocumentFragment();
      for (let vr = 0; vr < 8; vr++) {
        for (let vc = 0; vc < 8; vc++) {
          const sq = document.createElement('div');
          const isLight = (vr + vc) % 2 === 0;
          sq.className = 'grid-sq ' + (isLight ? 'light' : 'dark');
          frag.appendChild(sq);
        }
      }
      this.gridLayer.innerHTML = '';
      this.gridLayer.appendChild(frag);
    }

    _renderCoords() {
      this.coordLayer.innerHTML = '';
      if (!this.showCoords) return;
      const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      for (let i = 0; i < 8; i++) {
        // Rank label on left edge (vc=0, vr=i)
        const r = this.flipped ? i : 7 - i;
        const leftIsLight = (r + (this.flipped ? 7 : 0)) % 2 === 1;
        const rEl = document.createElement('span');
        rEl.className = `board-coord coord-rank ${leftIsLight ? 'on-light' : 'on-dark'}`;
        rEl.style.top = (i * 12.5 + 0.5) + '%';
        rEl.textContent = String(r + 1);
        this.coordLayer.appendChild(rEl);

        // File label on bottom edge (vr=7, vc=i)
        const f = this.flipped ? 7 - i : i;
        const botIsLight = ((this.flipped ? 7 : 0) + f) % 2 === 1;
        const fEl = document.createElement('span');
        fEl.className = `board-coord coord-file ${botIsLight ? 'on-light' : 'on-dark'}`;
        fEl.style.left = ((i + 1) * 12.5 - 2.2) + '%';
        fEl.textContent = files[f];
        this.coordLayer.appendChild(fEl);
      }
    }

    _renderHighlights() {
      this.highlightLayer.innerHTML = '';
      const addHl = (sq, cls, customColor) => {
        if (sq < 0 || (sq & 0x88) !== 0) return;
        const { vr, vc } = this._sqToVisual(sq);
        const div = document.createElement('div');
        div.className = `board-sq-highlight ${cls || ''}`;
        div.style.transform = `translate(${vc * 100}%, ${vr * 100}%)`;
        if (customColor) div.style.backgroundColor = customColor;
        this.highlightLayer.appendChild(div);
      };

      if (this.lastMove) {
        addHl(this.lastMove.from, 'last-move');
        addHl(this.lastMove.to, 'last-move');
      }
      if (this.selectedSq !== -1) {
        addHl(this.selectedSq, 'selected-sq');
      }
      if (this.board.isInCheck()) {
        const ksq = this.board.kingSq[this.board.turn];
        if (ksq >= 0) addHl(ksq, 'check-sq');
      }
      for (const [sq, color] of this.userHighlights.entries()) {
        addHl(sq, 'user-hl', color);
      }
    }

    _renderHints() {
      this.hintLayer.innerHTML = '';
      if (this.selectedSq === -1 || !this.legalTargets.length) return;
      const seen = new Set();
      for (const m of this.legalTargets) {
        const to = (m >>> 7) & 0x7f;
        if (seen.has(to)) continue;
        seen.add(to);
        const { vr, vc } = this._sqToVisual(to);
        const isCapture = this.board.board[to] !== 0 || (((m >>> 22) & 0xf) & global.ChessCore.FLAG_EP) !== 0;
        const hint = document.createElement('div');
        hint.className = 'board-legal-hint ' + (isCapture ? 'capture-ring' : 'quiet-dot');
        hint.style.transform = `translate(${vc * 100}%, ${vr * 100}%)`;
        this.hintLayer.appendChild(hint);
      }
    }

    _renderPieces() {
      const { PIECE_CODE_TO_ASSET } = global.ChessCore;
      this.pieceLayer.innerHTML = '';
      const slide = this.animateSlide;
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = (r << 4) | f;
          const p = this.board.board[sq];
          if (!p) continue;
          const { vr, vc } = this._sqToVisual(sq);
          const code = PIECE_CODE_TO_ASSET[p];
          const el = document.createElement('div');
          el.className = `board-piece ${code}`;
          el.setAttribute('data-sq', String(sq));
          if (this.pieceTheme === 'neo') {
            el.style.backgroundImage = `url('assets/pieces/${code}.png')`;
          } else {
            el.innerHTML = SVG_PIECES[code];
          }

          if (slide && slide.to === sq && slide.from !== slide.to) {
            const fromVis = this._sqToVisual(slide.from);
            el.style.transition = 'none';
            el.style.zIndex = '12';
            el.style.transform = `translate(${fromVis.vc * 100}%, ${fromVis.vr * 100}%)`;
            this.pieceLayer.appendChild(el);
            void el.offsetWidth;
            el.style.transition = 'transform 155ms cubic-bezier(0.22, 1, 0.36, 1)';
            el.style.transform = `translate(${vc * 100}%, ${vr * 100}%)`;
          } else {
            el.style.transform = `translate(${vc * 100}%, ${vr * 100}%)`;
            this.pieceLayer.appendChild(el);
          }
        }
      }
    }

    _renderArrows() {
      this.arrowSvg.innerHTML = '';

      const drawArrow = (fromSq, toSq, color, opacity, width) => {
        if (fromSq < 0 || toSq < 0 || fromSq === toSq) return;
        const fVis = this._sqToVisual(fromSq);
        const tVis = this._sqToVisual(toSq);
        const x1 = (fVis.vc + 0.5) * 12.5;
        const y1 = (fVis.vr + 0.5) * 12.5;
        const x2 = (tVis.vc + 0.5) * 12.5;
        const y2 = (tVis.vr + 0.5) * 12.5;

        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 1) return;
        const ux = dx / len, uy = dy / len;
        const px = -uy, py = ux;

        const headLen = 4.0;
        const headW = 2.8;
        const shaftW = width || 1.35;
        const startOff = 2.6;

        const sx = x1 + ux * startOff;
        const sy = y1 + uy * startOff;
        const bx = x2 - ux * headLen;
        const by = y2 - uy * headLen;

        const pts = [
          `${sx + px * shaftW},${sy + py * shaftW}`,
          `${bx + px * shaftW},${by + py * shaftW}`,
          `${bx + px * headW},${by + py * headW}`,
          `${x2},${y2}`,
          `${bx - px * headW},${by - py * headW}`,
          `${bx - px * shaftW},${by - py * shaftW}`,
          `${sx - px * shaftW},${sy - py * shaftW}`
        ].join(' ');

        const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        poly.setAttribute('points', pts);
        poly.setAttribute('fill', color);
        poly.setAttribute('opacity', String(opacity));
        this.arrowSvg.appendChild(poly);
      };

      if (!this.hideAnalysisOverlays) {
        if (this.showThreatArrow && this.threatMoveUci && this.threatMoveUci.length >= 4 && this.threatMoveUci !== this.bestMoveUci) {
          const tFrom = global.ChessCore.algToSq(this.threatMoveUci.slice(0, 2));
          const tTo = global.ChessCore.algToSq(this.threatMoveUci.slice(2, 4));
          drawArrow(tFrom, tTo, '#EB6150', 0.72, 1.15);
        }

        if (this.showBestArrow && this.bestMoveUci && this.bestMoveUci.length >= 4) {
          const fromSq = global.ChessCore.algToSq(this.bestMoveUci.slice(0, 2));
          const toSq = global.ChessCore.algToSq(this.bestMoveUci.slice(2, 4));
          drawArrow(fromSq, toSq, '#81B64C', 0.88, 1.38);
        }
      }

      for (const a of this.userArrows) {
        drawArrow(a.from, a.to, a.color, 0.82, 1.45);
      }
    }

    _renderBadges() {
      this.badgeLayer.innerHTML = '';

      // Classification badge on played destination square
      if (!this.hideAnalysisOverlays && this.showBadges && this.playedBadge && this.playedBadge.sq >= 0 && this.playedBadge.cls) {
        const { vr, vc } = this._sqToVisual(this.playedBadge.sq);
        const badge = document.createElement('div');
        badge.className = 'sq-class-badge badge-pop';
        badge.style.left = ((vc + 1) * 12.5) + '%';
        badge.style.top = (vr * 12.5) + '%';
        badge.innerHTML = global.ChessAnalyzer.getClassificationSvg(this.playedBadge.cls, 26);
        this.badgeLayer.appendChild(badge);
      }

      // Checkmate & Winner badges matching Chess.com HTML
      if (this.board.isCheckmate()) {
        const loserSide = this.board.turn;
        const winnerSide = loserSide ^ 8;
        const loserKing = this.board.kingSq[loserSide];
        const winnerKing = this.board.kingSq[winnerSide];

        if (loserKing >= 0) {
          const { vr, vc } = this._sqToVisual(loserKing);
          const el = document.createElement('div');
          el.className = 'sq-end-badge mate-badge';
          el.style.left = ((vc + 1) * 12.5) + '%';
          el.style.top = (vr * 12.5) + '%';
          el.innerHTML = MATE_SVG;
          this.badgeLayer.appendChild(el);
        }
        if (winnerKing >= 0) {
          const { vr, vc } = this._sqToVisual(winnerKing);
          const el = document.createElement('div');
          el.className = 'sq-end-badge winner-badge';
          el.style.left = ((vc + 1) * 12.5) + '%';
          el.style.top = (vr * 12.5) + '%';
          el.innerHTML = WINNER_SVG;
          this.badgeLayer.appendChild(el);
        }
      }
    }
  }

  global.ChessBoardUI = { ChessBoardUI };
})(window);
