(function () {
  "use strict";

  if (window.SilentApexArcade) return;

  /* ==========================================================================
     1. HELPERS, STORAGE & LOCALIZATION
     ========================================================================== */
  const SafeStore = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        return v !== null ? v : fallback;
      } catch (_) {
        return fallback;
      }
    },
    set(key, val) {
      try {
        localStorage.setItem(key, String(val));
      } catch (_) {}
    }
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getLang() {
    if (window.SilentApexContext && typeof window.SilentApexContext.getLang === "function") {
      return window.SilentApexContext.getLang();
    }
    return document.documentElement.lang === "en" ? "en" : "ar";
  }

  function setPageArcadeOpen(open) {
    const active = Boolean(open);
    if (window.SilentApexContext && typeof window.SilentApexContext.setArcadeOpen === "function") {
      window.SilentApexContext.setArcadeOpen(active);
    } else {
      document.documentElement.classList.toggle("arcade-open", active);
      document.body.classList.toggle("arcade-open", active);
      if (!active) {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
      }
    }
  }

  function getRankTitle(score, lang) {
    const isAr = lang === "ar";
    if (score >= 15000) return isAr ? "أسطورة الفينيق • PHOENIX LEGEND" : "PHOENIX LEGEND";
    if (score >= 9000) return isAr ? "نخبة القمة • APEX ELITE" : "APEX ELITE";
    if (score >= 4500) return isAr ? "أستاذ سايبر • CYBER MASTER" : "CYBER MASTER";
    if (score >= 2000) return isAr ? "محترف • PRO STRIKER" : "PRO STRIKER";
    if (score >= 800) return isAr ? "منافس • CONTENDER" : "CONTENDER";
    return isAr ? "مبتدئ • ROOKIE" : "ROOKIE";
  }

  const ARCADE_TEXT = {
    ar: {
      pacTitle: "CYBER PAC-MAN",
      pxTitle: "PHOENIX SHOOTER",
      score: "النقاط",
      lvl: "المستوى",
      wave: "الموجة",
      dash: "اندفاع",
      ready: "جاهز",
      pause: "إيقاف مؤقت",
      paused: "اللعبة متوقفة مؤقتاً",
      resume: "متابعة اللعب",
      restart: "إعادة الجولة",
      exit: "خروج",
      rank: "الترتيب",
      hangar: "الحظيرة",
      hangarTitle: "حظيرة تطوير الفينيق (HANGAR)",
      hangarSub: "طوّر مركبتك وأسلحتك باستخدام الشظايا (Shards)",
      plasma: "بلازما",
      nova: "نوفا",
      fever: "🔥 PHOENIX FEVER!",
      bossIncoming: "⚠️ تحذير: زعيم الأسطول قادم!",
      waveClear: "تم اجتياز الموجة",
      bonus: "مكافأة",
      lbTitle: "لوحة متصدري صالة SilentApex",
      lbSub: "أعلى 10 نتائج محفوظة محلياً مع ألقاب التصنيف",
      lbEmpty: "لا توجد نتائج محفوظة بعد — كن أول بطل يتصدر لوحة SilentApex!",
      lbSavePrompt: "أدخل اسمك (Player Tag) لحفظ نتيجتك في قائمة المتصدرين:",
      lbSaveBtn: "حفظ النتيجة",
      lbPlayAgain: "العب مجدداً",
      lbReset: "تصفير القائمة",
      lbSavedToast: "تم حفظ نتيجتك في لوحة المتصدرين!",
      pacGameOver: "انتهت الجولة — أمسكت بك الأشباح!",
      pxGameOver: "تحطمت مركبة الفينيق!",
      pacHint: "اسحب على الشاشة أو استخدم أزرار D-Pad / الأسهم و WASD",
      pxHint: "اسحب بإصبعك (المركبة ترتفع فوق الإبهام تلقائياً) أو بالماوس / WASD"
    },
    en: {
      pacTitle: "CYBER PAC-MAN",
      pxTitle: "PHOENIX SHOOTER",
      score: "SCORE",
      lvl: "LVL",
      wave: "WAVE",
      dash: "DASH",
      ready: "READY",
      pause: "Pause",
      paused: "GAME PAUSED",
      resume: "Resume",
      restart: "Restart",
      exit: "Exit",
      rank: "Rankings",
      hangar: "Hangar",
      hangarTitle: "PHOENIX UPGRADE HANGAR",
      hangarSub: "Upgrade ship weapons, shields & drones using Shards",
      plasma: "PLASMA",
      nova: "NOVA",
      fever: "🔥 PHOENIX FEVER!",
      bossIncoming: "⚠️ WARNING: DREADNOUGHT BOSS INCOMING!",
      waveClear: "WAVE CLEAR",
      bonus: "BONUS",
      lbTitle: "SilentApex Arcade Leaderboard",
      lbSub: "Top 10 locally saved scores with rank titles",
      lbEmpty: "No scores recorded yet — claim the #1 SilentApex spot!",
      lbSavePrompt: "Enter your player tag to save your score:",
      lbSaveBtn: "Save Score",
      lbPlayAgain: "Play Again",
      lbReset: "Reset Board",
      lbSavedToast: "Score saved to the SilentApex Leaderboard!",
      pacGameOver: "Game Over — Caught by the Ghosts!",
      pxGameOver: "Phoenix Starfighter Destroyed!",
      pacHint: "Swipe anywhere, use the D-Pad, or Arrow / WASD keys",
      pxHint: "Drag with touch (smart -55px thumb offset), mouse, or WASD/Arrows"
    }
  };

  function at(key) {
    const lang = getLang();
    return (ARCADE_TEXT[lang] && ARCADE_TEXT[lang][key]) || ARCADE_TEXT.ar[key] || key;
  }

  /* ==========================================================================
     2. LAZY-INJECTED SCOPED ARCADE STYLES (100dvh, touch-action: none)
     ========================================================================== */
  function injectArcadeStyles() {
    if (document.getElementById("sa-arcade-styles")) return;
    const style = document.createElement("style");
    style.id = "sa-arcade-styles";
    style.textContent = `
      .sa-arcade-overlay {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100dvh;
        z-index: 95;
        display: flex;
        flex-direction: column;
        background: #0a0414;
        color: #ffffff;
        overflow: hidden;
        overscroll-behavior: none;
        user-select: none;
        -webkit-user-select: none;
        font-family: var(--sa-font-body, "Cairo", sans-serif);
      }
      .sa-arcade-overlay[hidden] {
        display: none !important;
        pointer-events: none;
      }

      .sa-arc-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 12px;
        background: rgba(20, 8, 36, 0.96);
        border-bottom: 1px solid rgba(201, 167, 255, 0.28);
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .sa-arc-stats {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-family: var(--sa-font-display, "Orbitron", sans-serif);
        font-size: 0.76rem;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
      }
      .sa-arc-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 9px;
        border-radius: 10px;
        background: rgba(155, 92, 255, 0.16);
        border: 1px solid rgba(201, 167, 255, 0.34);
        color: #ffffff;
        white-space: nowrap;
      }
      .sa-arc-pill--gold {
        background: rgba(255, 178, 30, 0.16);
        border-color: rgba(255, 178, 30, 0.45);
        color: #fde68a;
      }
      .sa-arc-pill--cyan {
        background: rgba(0, 255, 213, 0.14);
        border-color: rgba(0, 255, 213, 0.44);
        color: #99f6e4;
      }
      .sa-arc-pill--fever {
        background: linear-gradient(135deg, #f59e0b, #ec4899);
        border-color: #fef08a;
        color: #14071d;
        animation: saArcPulse 0.6s ease-in-out infinite alternate;
      }
      @keyframes saArcPulse {
        from { transform: scale(1); }
        to { transform: scale(1.06); }
      }

      .sa-arc-top-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .sa-arc-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-width: 44px;
        min-height: 44px;
        padding: 0 12px;
        border-radius: 12px;
        border: 1px solid rgba(201, 167, 255, 0.36);
        background: rgba(155, 92, 255, 0.18);
        color: #ffffff;
        font-family: var(--sa-font-body, "Cairo", sans-serif);
        font-size: 0.84rem;
        font-weight: 800;
        cursor: pointer;
        touch-action: manipulation;
        white-space: nowrap;
        transition: background-color 140ms ease, border-color 140ms ease, opacity 140ms ease;
      }
      .sa-arc-btn:hover:not(:disabled) {
        background: rgba(155, 92, 255, 0.36);
        border-color: #c9a7ff;
      }
      .sa-arc-btn:disabled {
        opacity: 0.48;
        cursor: not-allowed;
      }
      .sa-arc-btn--primary {
        background: #7c3aed;
        border-color: #c9a7ff;
        color: #ffffff;
      }
      .sa-arc-btn--gold {
        background: rgba(255, 178, 30, 0.22);
        border-color: rgba(255, 178, 30, 0.6);
        color: #fde68a;
      }
      .sa-arc-btn--cyan {
        background: rgba(0, 255, 213, 0.18);
        border-color: rgba(0, 255, 213, 0.56);
        color: #ccfbf1;
      }
      .sa-arc-btn--danger {
        background: rgba(239, 68, 68, 0.22);
        border-color: rgba(248, 113, 113, 0.55);
        color: #fecaca;
      }

      .sa-arc-stage {
        position: relative;
        flex: 1 1 auto;
        min-height: 0;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        background: radial-gradient(circle at 50% 45%, #190a2e 0%, #090312 75%);
      }
      .sa-arc-canvas {
        display: block;
        width: 100%;
        height: 100%;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
      }

      /* Pac-Man Mobile D-Pad + Dash Bar */
      .sa-pac-controls {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));
        background: rgba(16, 6, 28, 0.96);
        border-top: 1px solid rgba(201, 167, 255, 0.24);
      }
      .sa-dpad {
        display: grid;
        grid-template-columns: repeat(3, 52px);
        grid-template-rows: repeat(2, 48px);
        gap: 6px;
        direction: ltr;
      }
      .sa-dpad-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 52px;
        height: 48px;
        border-radius: 12px;
        border: 1.5px solid rgba(201, 167, 255, 0.42);
        background: rgba(155, 92, 255, 0.2);
        color: #ffffff;
        font-size: 1.15rem;
        font-weight: 900;
        cursor: pointer;
        touch-action: manipulation;
      }
      .sa-dpad-btn:active,
      .sa-dpad-btn.is-pressed {
        background: #9b5cff;
        border-color: #00ffd5;
      }
      .sa-dpad-up { grid-column: 2; grid-row: 1; }
      .sa-dpad-left { grid-column: 1; grid-row: 2; }
      .sa-dpad-down { grid-column: 2; grid-row: 2; }
      .sa-dpad-right { grid-column: 3; grid-row: 2; }

      .sa-pac-side-actions {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 118px;
      }
      .sa-pac-hint {
        display: none;
        font-size: 0.78rem;
        font-weight: 700;
        color: #d6cbe5;
        text-align: center;
        max-width: 240px;
      }

      /* Phoenix Boss Bar & Bottom One-Handed Action Deck */
      .sa-boss-bar-wrap {
        padding: 6px 12px;
        background: rgba(24, 8, 42, 0.94);
        border-bottom: 1px solid rgba(244, 63, 94, 0.42);
        flex-shrink: 0;
      }
      .sa-boss-bar-wrap[hidden] { display: none; }
      .sa-boss-bar-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-family: var(--sa-font-display, "Orbitron", sans-serif);
        font-size: 0.72rem;
        font-weight: 900;
        color: #fda4af;
        margin-bottom: 4px;
      }
      .sa-boss-track {
        width: 100%;
        height: 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.12);
        overflow: hidden;
      }
      .sa-boss-fill {
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #f43f5e, #ffb21e, #9b5cff);
        transition: width 120ms linear;
      }

      .sa-px-deck {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 8px 12px calc(10px + env(safe-area-inset-bottom, 0px));
        background: rgba(16, 6, 28, 0.96);
        border-top: 1px solid rgba(201, 167, 255, 0.24);
      }
      .sa-px-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        font-family: var(--sa-font-display, "Orbitron", sans-serif);
        font-size: 0.72rem;
        font-weight: 800;
        color: #d6cbe5;
      }
      .sa-px-controls {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      .sa-px-controls .sa-arc-btn {
        min-height: 48px;
        padding: 0 6px;
        font-size: 0.76rem;
        width: 100%;
      }

      /* Sub-Overlays: Pause, Boss Alert, Wave Clear, Hangar */
      .sa-arc-suboverlay {
        position: absolute;
        inset: 0;
        z-index: 25;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(9, 3, 18, 0.82);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      .sa-arc-suboverlay[hidden] {
        display: none !important;
        pointer-events: none;
      }

      .sa-arc-panel {
        width: 100%;
        max-width: 520px;
        max-height: calc(100% - 16px);
        overflow-y: auto;
        padding: 18px;
        border-radius: 20px;
        background: #1b1028;
        border: 1.5px solid rgba(201, 167, 255, 0.45);
        color: #ffffff;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .sa-arc-panel h3 {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 900;
      }
      .sa-hangar-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
      }
      .sa-hangar-item {
        padding: 12px;
        border-radius: 14px;
        background: rgba(201, 167, 255, 0.08);
        border: 1px solid rgba(201, 167, 255, 0.24);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
      }
      .sa-hangar-item-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 0.86rem;
        font-weight: 800;
      }
      .sa-hangar-item-desc {
        margin: 0;
        font-size: 0.76rem;
        color: #d6cbe5;
      }

      .sa-banner-float {
        position: absolute;
        inset-inline: 16px;
        top: 24%;
        z-index: 15;
        display: flex;
        justify-content: center;
        pointer-events: none;
      }
      .sa-banner-float[hidden] {
        display: none !important;
        pointer-events: none;
      }
      .sa-banner-chip {
        padding: 12px 22px;
        border-radius: 16px;
        background: rgba(20, 7, 36, 0.92);
        border: 2px solid #00ffd5;
        color: #ffffff;
        font-family: var(--sa-font-display, "Orbitron", "Cairo", sans-serif);
        font-size: 0.95rem;
        font-weight: 900;
        text-align: center;
        box-shadow: 0 0 28px rgba(0, 255, 213, 0.45);
      }

      /* Unified Leaderboard Modal (Respects Dark & Light Theme Tokens!) */
      .sa-lb-modal {
        position: fixed;
        inset: 0;
        z-index: 98;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: var(--sa-modal-backdrop, rgba(8, 3, 14, 0.82));
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      .sa-lb-modal[hidden] {
        display: none !important;
        pointer-events: none;
      }
      .sa-lb-dialog {
        position: relative;
        width: 100%;
        max-width: 540px;
        max-height: 90dvh;
        overflow-y: auto;
        padding: 22px 18px;
        border-radius: 22px;
        background: var(--sa-surface, #1b1028);
        color: var(--sa-text, #ffffff);
        border: 2px solid var(--sa-border-strong, rgba(201, 167, 255, 0.48));
        box-shadow: var(--sa-shadow-hover);
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .sa-lb-tabs {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      .sa-lb-tab {
        min-height: 44px;
        padding: 8px 12px;
        border-radius: 12px;
        border: 1px solid var(--sa-border-strong);
        background: var(--sa-surface-alt);
        color: var(--sa-text);
        font-weight: 800;
        cursor: pointer;
      }
      .sa-lb-tab.is-active {
        background: var(--sa-btn-primary-bg);
        color: var(--sa-btn-primary-text);
        border-color: var(--sa-btn-primary-border);
      }
      .sa-lb-savebox {
        padding: 14px;
        border-radius: 16px;
        background: var(--sa-trophy-bg);
        border: 1.5px solid var(--sa-trophy-border);
        color: var(--sa-text);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .sa-lb-savebox[hidden] { display: none; }
      .sa-lb-input-row {
        display: flex;
        gap: 8px;
      }
      .sa-lb-input {
        flex: 1;
        min-width: 0;
        min-height: 44px;
        padding: 8px 12px;
        border-radius: 10px;
        border: 1px solid var(--sa-border-strong);
        background: var(--sa-surface-elevated);
        color: var(--sa-text);
        font-weight: 700;
      }
      .sa-lb-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .sa-lb-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 12px;
        background: var(--sa-surface-alt);
        border: 1px solid var(--sa-border);
      }
      .sa-lb-row--top {
        border-color: var(--sa-trophy-border);
      }
      .sa-lb-footer {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: space-between;
      }

      @media (min-width: 640px) {
        .sa-pac-hint { display: block; }
        .sa-hangar-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .sa-px-controls .sa-arc-btn { font-size: 0.84rem; }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     3. PROCEDURAL WEB AUDIO ARCADE SFX ENGINE (Respects Global Mute)
     ========================================================================== */
  class ArcadeAudioFX {
    constructor() {
      this.ctx = null;
    }

    isEnabled() {
      if (window.SilentApexContext && typeof window.SilentApexContext.isSfxEnabled === "function") {
        return window.SilentApexContext.isSfxEnabled();
      }
      return SafeStore.get("sa_sfx", "1") === "1";
    }

    _ctx() {
      if (!this.isEnabled()) return null;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!this.ctx) this.ctx = new AC();
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      } catch (_) {
        return null;
      }
    }

    _tone(type, f1, f2, dur, vol, delay) {
      const ctx = this._ctx();
      if (!ctx) return;
      const start = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), start + dur);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.015);
    }

    playClick() {
      this._tone("triangle", 520, 290, 0.06, 0.055, 0);
    }

    playPellet(isPower) {
      if (isPower) {
        this._tone("sine", 420, 920, 0.14, 0.085, 0);
        this._tone("triangle", 640, 1280, 0.14, 0.06, 0.07);
      } else {
        this._tone("triangle", 320, 540, 0.05, 0.04, 0);
      }
    }

    playGhostEat(comboIdx) {
      const base = 320 + Math.min(comboIdx, 4) * 140;
      this._tone("sawtooth", base, base * 2.2, 0.18, 0.075, 0);
    }

    playBonus() {
      this._tone("triangle", 523, 659, 0.09, 0.07, 0);
      this._tone("triangle", 659, 784, 0.09, 0.07, 0.08);
      this._tone("sine", 784, 1046, 0.18, 0.08, 0.16);
    }

    playDash() {
      this._tone("sawtooth", 220, 880, 0.14, 0.065, 0);
    }

    playPacDeath() {
      this._tone("sawtooth", 520, 75, 0.52, 0.095, 0);
    }

    playLaser(weaponType) {
      if (weaponType === "rail") {
        this._tone("sawtooth", 1180, 260, 0.09, 0.04, 0);
      } else if (weaponType === "bazooka") {
        this._tone("square", 260, 85, 0.12, 0.05, 0);
      } else if (weaponType === "wave") {
        this._tone("sine", 680, 380, 0.08, 0.038, 0);
      } else if (weaponType === "spread") {
        this._tone("triangle", 860, 240, 0.07, 0.034, 0);
      } else {
        this._tone("triangle", 760, 230, 0.07, 0.032, 0);
      }
    }

    playExplosion(big) {
      this._tone("sawtooth", big ? 160 : 210, 32, big ? 0.34 : 0.14, big ? 0.11 : 0.055, 0);
    }

    playBossLaser() {
      this._tone("sawtooth", 140, 620, 0.28, 0.08, 0);
      this._tone("square", 110, 58, 0.42, 0.09, 0.24);
    }

    playFever() {
      this._tone("triangle", 440, 880, 0.14, 0.08, 0);
      this._tone("sine", 660, 1320, 0.2, 0.08, 0.1);
    }

    playWaveClear() {
      this._tone("triangle", 523, 523, 0.09, 0.07, 0);
      this._tone("triangle", 659, 659, 0.09, 0.07, 0.09);
      this._tone("triangle", 784, 1046, 0.24, 0.08, 0.18);
    }

    playUpgrade() {
      this._tone("sine", 540, 1080, 0.16, 0.075, 0);
    }
  }

  /* ==========================================================================
     4. UNIFIED LEADERBOARD (TOP 10 PER GAME IN LOCALSTORAGE + RANK TITLES)
     ========================================================================== */
  class ArcadeLeaderboard {
    constructor(audio, onReplay) {
      this.audio = audio;
      this.onReplay = onReplay;
      this.keys = {
        pacman: "sa_lb_pacman_v2",
        phoenix: "sa_lb_phoenix_v2"
      };
      this.activeTab = "pacman";
      this.pendingSave = null;
      this.modal = null;
      this._onKeyDown = (e) => {
        if (e.key === "Escape" && this.modal && !this.modal.hidden) {
          e.preventDefault();
          this.close();
        }
      };
      this._buildDOM();
    }

    _buildDOM() {
      const mount = document.getElementById("arcade-modal-mount") || document.body;
      const wrap = document.createElement("div");
      wrap.id = "sa-arcade-lb-modal";
      wrap.className = "sa-lb-modal";
      wrap.setAttribute("role", "dialog");
      wrap.setAttribute("aria-modal", "true");
      wrap.hidden = true;

      wrap.innerHTML = `
        <div class="sa-lb-dialog">
          <button type="button" id="sa-lb-close" class="modal-close-btn" aria-label="Close">✕</button>
          <div style="padding-inline-end:44px;">
            <span class="sa-kicker" style="margin-bottom:2px;">SILENTAPEX ARCADE RANKING</span>
            <h3 id="sa-lb-title" style="margin:0;font-size:1.25rem;font-weight:900;"></h3>
            <p id="sa-lb-sub" style="margin:4px 0 0;font-size:0.82rem;color:var(--sa-text-muted);font-weight:600;"></p>
          </div>

          <div class="sa-lb-tabs" role="tablist">
            <button type="button" class="sa-lb-tab is-active" data-lb-tab="pacman">Pac-Man</button>
            <button type="button" class="sa-lb-tab" data-lb-tab="phoenix">Phoenix Shooter</button>
          </div>

          <div id="sa-lb-savebox" class="sa-lb-savebox" hidden>
            <div id="sa-lb-gameover-title" style="font-weight:900;font-size:0.95rem;"></div>
            <div style="font-family:var(--sa-font-display);font-size:1.35rem;font-weight:900;" dir="ltr">
              <span id="sa-lb-final-score">0</span> PTS
            </div>
            <div id="sa-lb-save-prompt" style="font-size:0.82rem;font-weight:700;"></div>
            <div class="sa-lb-input-row">
              <input id="sa-lb-name-input" type="text" maxlength="20" class="sa-lb-input" placeholder="Player Tag..." />
              <button type="button" id="sa-lb-save-btn" class="btn btn-primary btn-sm"></button>
            </div>
          </div>

          <div id="sa-lb-list" class="sa-lb-list"></div>

          <div class="sa-lb-footer">
            <button type="button" id="sa-lb-play-again" class="btn btn-primary btn-sm"></button>
            <button type="button" id="sa-lb-reset" class="btn btn-secondary btn-sm"></button>
          </div>
        </div>
      `;

      mount.appendChild(wrap);
      this.modal = wrap;

      wrap.addEventListener("click", (e) => {
        if (e.target === wrap || e.target.closest("#sa-lb-close")) {
          this.close();
          return;
        }
        const tabBtn = e.target.closest("[data-lb-tab]");
        if (tabBtn) {
          this.audio.playClick();
          this.setTab(tabBtn.getAttribute("data-lb-tab"));
        }
      });

      const saveBtn = wrap.querySelector("#sa-lb-save-btn");
      if (saveBtn) {
        saveBtn.addEventListener("click", () => this._commitPendingScore());
      }

      const nameInput = wrap.querySelector("#sa-lb-name-input");
      if (nameInput) {
        nameInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            this._commitPendingScore();
          }
        });
      }

      const playAgainBtn = wrap.querySelector("#sa-lb-play-again");
      if (playAgainBtn) {
        playAgainBtn.addEventListener("click", () => {
          this.audio.playClick();
          const target = this.activeTab;
          this.close();
          if (typeof this.onReplay === "function") this.onReplay(target);
        });
      }

      const resetBtn = wrap.querySelector("#sa-lb-reset");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          this.audio.playClick();
          SafeStore.set(this.keys[this.activeTab], "[]");
          this.render();
        });
      }
    }

    getScores(gameType) {
      try {
        const raw = JSON.parse(SafeStore.get(this.keys[gameType] || this.keys.pacman, "[]"));
        return Array.isArray(raw) ? raw.slice(0, 10) : [];
      } catch (_) {
        return [];
      }
    }

    saveScore(gameType, name, score, stageNum) {
      const cleanName = (String(name || "").trim() || "ApexPlayer").slice(0, 20);
      SafeStore.set("sa_arcade_player_name", cleanName);
      const list = this.getScores(gameType);
      list.push({
        name: cleanName,
        score: Math.max(0, Math.floor(score)),
        stage: Math.max(1, Math.floor(stageNum || 1)),
        tier: getRankTitle(score, getLang()),
        ts: Date.now()
      });
      list.sort((a, b) => b.score - a.score);
      SafeStore.set(this.keys[gameType], JSON.stringify(list.slice(0, 10)));
    }

    _commitPendingScore() {
      if (!this.pendingSave) return;
      const inp = this.modal.querySelector("#sa-lb-name-input");
      const name = inp ? inp.value : "";
      this.saveScore(
        this.pendingSave.gameType,
        name,
        this.pendingSave.score,
        this.pendingSave.stage
      );
      this.pendingSave = null;
      this.modal.querySelector("#sa-lb-savebox").hidden = true;
      this.audio.playBonus();
      if (window.SilentApexContext && window.SilentApexContext.showToast) {
        window.SilentApexContext.showToast(at("lbSavedToast"));
      }
      this.render();
    }

    setTab(tab) {
      this.activeTab = tab === "phoenix" ? "phoenix" : "pacman";
      this.modal.querySelectorAll("[data-lb-tab]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-lb-tab") === this.activeTab);
      });
      this.render();
    }

    open(gameType, gameOverPayload) {
      this.modal.querySelector("#sa-lb-title").textContent = at("lbTitle");
      this.modal.querySelector("#sa-lb-sub").textContent = at("lbSub");
      this.modal.querySelector("#sa-lb-save-prompt").textContent = at("lbSavePrompt");
      this.modal.querySelector("#sa-lb-save-btn").textContent = at("lbSaveBtn");
      this.modal.querySelector("#sa-lb-play-again").textContent = at("lbPlayAgain");
      this.modal.querySelector("#sa-lb-reset").textContent = at("lbReset");

      this.setTab(gameType || "pacman");
      const saveBox = this.modal.querySelector("#sa-lb-savebox");

      if (gameOverPayload && typeof gameOverPayload.score === "number") {
        this.pendingSave = {
          gameType: this.activeTab,
          score: gameOverPayload.score,
          stage: gameOverPayload.stage || 1
        };
        this.modal.querySelector("#sa-lb-gameover-title").textContent =
          this.activeTab === "phoenix" ? at("pxGameOver") : at("pacGameOver");
        this.modal.querySelector("#sa-lb-final-score").textContent = String(
          Math.floor(gameOverPayload.score)
        );
        const inp = this.modal.querySelector("#sa-lb-name-input");
        if (inp) {
          inp.value = SafeStore.get("sa_arcade_player_name", "");
          setTimeout(() => inp.focus(), 60);
        }
        saveBox.hidden = false;
      } else {
        this.pendingSave = null;
        saveBox.hidden = true;
      }

      this.modal.hidden = false;
      setPageArcadeOpen(true);
      window.addEventListener("keydown", this._onKeyDown);
    }

    close() {
      if (!this.modal) return;
      this.modal.hidden = true;
      this.pendingSave = null;
      window.removeEventListener("keydown", this._onKeyDown);
      setPageArcadeOpen(false);
    }

    render() {
      const listEl = this.modal.querySelector("#sa-lb-list");
      if (!listEl) return;
      const rows = this.getScores(this.activeTab);
      if (!rows.length) {
        listEl.innerHTML = `<div style="padding:18px;border-radius:14px;background:var(--sa-surface-alt);border:1px solid var(--sa-border);text-align:center;font-size:0.84rem;font-weight:700;color:var(--sa-text-muted);">${escapeHtml(at("lbEmpty"))}</div>`;
        return;
      }
      const medals = ["🥇", "🥈", "🥉"];
      const unit = this.activeTab === "phoenix" ? "WAVE" : "LVL";
      listEl.innerHTML = rows
        .map((r, i) => {
          const badge = medals[i] || `#${i + 1}`;
          return `
            <div class="sa-lb-row ${i === 0 ? "sa-lb-row--top" : ""}">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <span class="font-display" style="width:28px;text-align:center;font-weight:900;font-size:0.9rem;flex-shrink:0;">${badge}</span>
                <div style="min-width:0;">
                  <div style="font-size:0.86rem;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(r.name)}</div>
                  <div style="font-size:0.72rem;font-weight:700;color:var(--sa-text-muted);" dir="ltr">${unit} ${r.stage} • ${escapeHtml(r.tier || getRankTitle(r.score, getLang()))}</div>
                </div>
              </div>
              <span class="font-display tabular-nums" style="font-size:0.9rem;font-weight:900;color:var(--sa-trophy-text);flex-shrink:0;" dir="ltr">${r.score} PTS</span>
            </div>
          `;
        })
        .join("");
    }
  }

  /* ==========================================================================
     5. PAC-MAN ARCADE (CYBER NEON MAZE + 4 GHOSTS + WARP TUNNELS + DASH + D-PAD)
     ========================================================================== */
  // Legend: # wall, . pellet, o power pellet, ' ' empty, G ghost house, P pac spawn
  const PAC_MAZES = [
    [
      "###################",
      "#o.......#.......o#",
      "#.##.###.#.###.##.#",
      "#.................#",
      "#.##.#.#####.#.##.#",
      "#....#...#...#....#",
      "####.### # ###.####",
      "   #.#       #.#   ",
      "####.# ## ## #.####",
      "    .  #GGG#  .    ",
      "####.# ##### #.####",
      "   #.#   P   #.#   ",
      "####.# ##### #.####",
      "#........#........#",
      "#.##.###.#.###.##.#",
      "#o.#..... .....#.o#",
      "##.#.#.#####.#.#.##",
      "#....#...#...#....#",
      "#.######.#.######.#",
      "#.................#",
      "###################"
    ],
    [
      "###################",
      "#o...#.......#...o#",
      "#.##.#.#####.#.##.#",
      "#.................#",
      "#.####.#...#.####.#",
      "#......#.#.#......#",
      "####.###.#.###.####",
      "   #.#       #.#   ",
      "####.# ## ## #.####",
      "    .  #GGG#  .    ",
      "####.# ##### #.####",
      "   #.#   P   #.#   ",
      "####.# ##.## #.####",
      "#....#...#...#....#",
      "#.##.###.#.###.##.#",
      "#o....... .......o#",
      "#.####.#####.####.#",
      "#.#....#...#....#.#",
      "#.#.##.#.#.#.##.#.#",
      "#.................#",
      "###################"
    ]
  ];

  const DIRS = {
    left: { x: -1, y: 0, angle: Math.PI },
    right: { x: 1, y: 0, angle: 0 },
    up: { x: 0, y: -1, angle: -Math.PI / 2 },
    down: { x: 0, y: 1, angle: Math.PI / 2 }
  };

  class PacManArcade {
    constructor(audio, leaderboard) {
      this.audio = audio;
      this.leaderboard = leaderboard;
      this.active = false;
      this.paused = false;
      this.rafId = 0;
      this.lastTime = 0;

      this.cols = 19;
      this.rows = 21;
      this.tunnelRow = 9;
      this.tileSize = 20;
      this.offsetX = 0;
      this.offsetY = 0;
      this.canvasW = 360;
      this.canvasH = 420;

      this.grid = [];
      this.pelletsLeft = 0;
      this.score = 0;
      this.level = 1;
      this.lives = 3;
      this.powerTimer = 0;
      this.ghostEatCombo = 0;
      this.modeTimer = 0;
      this.chaseMode = false;
      this.invulnTimer = 0;
      this.dashTimer = 0;
      this.dashCd = 0;
      this.dashTrail = [];
      this.bonus = null;
      this.bonusTimer = 14;
      this.floatingTexts = [];
      this.particles = [];
      this.pac = { col: 9, row: 11, x: 9.5, y: 11.5, dir: DIRS.left, nextDir: DIRS.left, mouth: 0.25 };
      this.ghosts = [];
      this.touchStart = null;

      this._buildDOM();
      this._bindEvents();
    }

    _buildDOM() {
      const mount = document.getElementById("arcade-stage-mount") || document.body;
      const overlay = document.createElement("div");
      overlay.id = "sa-pacman-overlay";
      overlay.className = "sa-arcade-overlay";
      overlay.hidden = true;

      overlay.innerHTML = `
        <div class="sa-arc-topbar">
          <div class="sa-arc-stats" dir="ltr">
            <span class="sa-arc-pill sa-arc-pill--gold">SCORE <strong id="sa-pm-score">0</strong></span>
            <span class="sa-arc-pill sa-arc-pill--cyan">LVL <strong id="sa-pm-lvl">1</strong></span>
            <span class="sa-arc-pill" id="sa-pm-lives" aria-label="Lives">❤️❤️❤️</span>
          </div>
          <div class="sa-arc-top-actions">
            <button type="button" id="sa-pm-sfx" class="sa-arc-btn" aria-label="Toggle SFX">🔊</button>
            <button type="button" id="sa-pm-pause-top" class="sa-arc-btn" aria-label="Pause">⏸️</button>
            <button type="button" id="sa-pm-rank" class="sa-arc-btn sa-arc-btn--gold">🏆</button>
            <button type="button" id="sa-pm-exit" class="sa-arc-btn sa-arc-btn--danger">✕</button>
          </div>
        </div>

        <div class="sa-arc-stage" id="sa-pm-stage">
          <canvas id="sa-pm-canvas" class="sa-arc-canvas"></canvas>

          <div id="sa-pm-pause-overlay" class="sa-arc-suboverlay" hidden>
            <div class="sa-arc-panel" style="max-width:340px;text-align:center;">
              <h3 id="sa-pm-pause-title">PAUSED</h3>
              <button type="button" id="sa-pm-resume" class="sa-arc-btn sa-arc-btn--primary" style="width:100%;"></button>
              <button type="button" id="sa-pm-restart" class="sa-arc-btn" style="width:100%;"></button>
              <button type="button" id="sa-pm-quit-pause" class="sa-arc-btn sa-arc-btn--danger" style="width:100%;"></button>
            </div>
          </div>
        </div>

        <div class="sa-pac-controls">
          <div class="sa-dpad" aria-label="Directional Pad">
            <button type="button" class="sa-dpad-btn sa-dpad-up" data-dir="up" aria-label="Up">▲</button>
            <button type="button" class="sa-dpad-btn sa-dpad-left" data-dir="left" aria-label="Left">◀</button>
            <button type="button" class="sa-dpad-btn sa-dpad-down" data-dir="down" aria-label="Down">▼</button>
            <button type="button" class="sa-dpad-btn sa-dpad-right" data-dir="right" aria-label="Right">▶</button>
          </div>

          <p id="sa-pm-hint" class="sa-pac-hint"></p>

          <div class="sa-pac-side-actions">
            <button type="button" id="sa-pm-dash" class="sa-arc-btn sa-arc-btn--cyan" style="width:100%;min-height:48px;">
              ⚡ <span id="sa-pm-dash-text">DASH</span>
            </button>
            <button type="button" id="sa-pm-pause" class="sa-arc-btn" style="width:100%;">
              ⏸️ <span id="sa-pm-pause-btn-text">Pause</span>
            </button>
          </div>
        </div>
      `;

      mount.appendChild(overlay);
      this.overlay = overlay;
      this.stage = overlay.querySelector("#sa-pm-stage");
      this.canvas = overlay.querySelector("#sa-pm-canvas");
      this.ctx = this.canvas.getContext("2d");
    }

    _bindEvents() {
      this._onKeyDown = (e) => {
        if (!this.active) return;
        const k = e.key.toLowerCase();
        if (k === "arrowleft" || k === "a") {
          e.preventDefault();
          this._queueDir("left");
        } else if (k === "arrowright" || k === "d") {
          e.preventDefault();
          this._queueDir("right");
        } else if (k === "arrowup" || k === "w") {
          e.preventDefault();
          this._queueDir("up");
        } else if (k === "arrowdown" || k === "s") {
          e.preventDefault();
          this._queueDir("down");
        } else if (k === " " || k === "shift") {
          e.preventDefault();
          this.triggerDash();
        } else if (k === "p" || k === "escape") {
          e.preventDefault();
          this.togglePause();
        }
      };

      this._onVisibility = () => {
        if (document.hidden && this.active && !this.paused) {
          this.setPaused(true);
        }
      };

      this.resizeObserver = new ResizeObserver(() => {
        if (this.active) this.resize();
      });
      this.resizeObserver.observe(this.stage);

      // Swipe gesture on canvas
      this.canvas.addEventListener(
        "pointerdown",
        (e) => {
          if (!this.active || this.paused) return;
          this.touchStart = { x: e.clientX, y: e.clientY };
        },
        { passive: true }
      );

      this.canvas.addEventListener(
        "pointermove",
        (e) => {
          if (!this.active || this.paused || !this.touchStart) return;
          const dx = e.clientX - this.touchStart.x;
          const dy = e.clientY - this.touchStart.y;
          if (Math.hypot(dx, dy) >= 20) {
            if (Math.abs(dx) > Math.abs(dy)) {
              this._queueDir(dx > 0 ? "right" : "left");
            } else {
              this._queueDir(dy > 0 ? "down" : "up");
            }
            this.touchStart = { x: e.clientX, y: e.clientY };
          }
        },
        { passive: true }
      );

      const clearTouch = () => {
        this.touchStart = null;
      };
      this.canvas.addEventListener("pointerup", clearTouch, { passive: true });
      this.canvas.addEventListener("pointercancel", clearTouch, { passive: true });

      // Virtual D-Pad
      this.overlay.querySelectorAll("[data-dir]").forEach((btn) => {
        const dir = btn.getAttribute("data-dir");
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          btn.classList.add("is-pressed");
          this._queueDir(dir);
        });
        const release = () => btn.classList.remove("is-pressed");
        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointercancel", release);
        btn.addEventListener("pointerleave", release);
      });

      this.overlay.querySelector("#sa-pm-dash").addEventListener("click", () => this.triggerDash());
      this.overlay.querySelector("#sa-pm-pause").addEventListener("click", () => this.togglePause());
      this.overlay.querySelector("#sa-pm-pause-top").addEventListener("click", () => this.togglePause());
      this.overlay.querySelector("#sa-pm-resume").addEventListener("click", () => this.setPaused(false));
      this.overlay.querySelector("#sa-pm-restart").addEventListener("click", () => this.start());
      this.overlay.querySelector("#sa-pm-quit-pause").addEventListener("click", () => this.stop());
      this.overlay.querySelector("#sa-pm-exit").addEventListener("click", () => this.stop());
      this.overlay.querySelector("#sa-pm-rank").addEventListener("click", () => {
        this.audio.playClick();
        this.stop();
        this.leaderboard.open("pacman", null);
      });
      this.overlay.querySelector("#sa-pm-sfx").addEventListener("click", () => {
        if (window.SilentApexContext && window.SilentApexContext.toggleSfx) {
          window.SilentApexContext.toggleSfx();
        }
        this._syncSfxIcon();
      });
    }

    _syncSfxIcon() {
      const btn = this.overlay.querySelector("#sa-pm-sfx");
      if (btn) btn.textContent = this.audio.isEnabled() ? "🔊" : "🔇";
    }

    _queueDir(name) {
      if (DIRS[name]) {
        this.pac.nextDir = DIRS[name];
      }
    }

    resize() {
      const rect = this.stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvasW = Math.max(260, Math.floor(rect.width));
      this.canvasH = Math.max(260, Math.floor(rect.height));
      this.canvas.width = Math.floor(this.canvasW * dpr);
      this.canvas.height = Math.floor(this.canvasH * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const pad = 10;
      this.tileSize = Math.floor(
        Math.min((this.canvasW - pad * 2) / this.cols, (this.canvasH - pad * 2) / this.rows)
      );
      this.offsetX = Math.floor((this.canvasW - this.tileSize * this.cols) / 2);
      this.offsetY = Math.floor((this.canvasH - this.tileSize * this.rows) / 2);
    }

    _loadLevel(lvl) {
      const template = PAC_MAZES[(lvl - 1) % PAC_MAZES.length];
      this.grid = [];
      this.pelletsLeft = 0;

      for (let r = 0; r < this.rows; r += 1) {
        const rowArr = [];
        const line = template[r] || "";
        for (let c = 0; c < this.cols; c += 1) {
          const ch = line[c] || " ";
          if (ch === "#") {
            rowArr.push(1);
          } else if (ch === ".") {
            rowArr.push(2);
            this.pelletsLeft += 1;
          } else if (ch === "o") {
            rowArr.push(3);
            this.pelletsLeft += 1;
          } else {
            rowArr.push(0);
          }
        }
        this.grid.push(rowArr);
      }

      this._resetPositions();
      this.bonus = null;
      this.bonusTimer = 15;
    }

    _resetPositions() {
      this.pac = {
        x: 9.5,
        y: 11.5,
        dir: DIRS.left,
        nextDir: DIRS.left,
        mouth: 0.25,
        mouthDir: 1
      };
      this.dashTimer = 0;
      this.dashTrail = [];
      this.invulnTimer = 1.4;
      this.powerTimer = 0;
      this.ghostEatCombo = 0;

      const baseSpeed = Math.min(6.4, 4.1 + (this.level - 1) * 0.35);
      this.ghosts = [
        {
          id: "blinky",
          name: "Blinky",
          color: "#ff3b6b",
          x: 9.5,
          y: 7.5,
          dir: DIRS.left,
          homeX: 17,
          homeY: 1,
          speed: baseSpeed * 1.04,
          eaten: false,
          releaseTimer: 0
        },
        {
          id: "pinky",
          name: "Pinky",
          color: "#f472b6",
          x: 8.5,
          y: 9.5,
          dir: DIRS.up,
          homeX: 1,
          homeY: 1,
          speed: baseSpeed * 1.0,
          eaten: false,
          releaseTimer: 1.8
        },
        {
          id: "inky",
          name: "Inky",
          color: "#00ffd5",
          x: 9.5,
          y: 9.5,
          dir: DIRS.up,
          homeX: 17,
          homeY: 19,
          speed: baseSpeed * 0.96,
          eaten: false,
          releaseTimer: 3.6
        },
        {
          id: "clyde",
          name: "Clyde",
          color: "#ffb21e",
          x: 10.5,
          y: 9.5,
          dir: DIRS.up,
          homeX: 1,
          homeY: 19,
          speed: baseSpeed * 0.93,
          eaten: false,
          releaseTimer: 5.2
        }
      ];
    }

    start() {
      this.leaderboard.close();
      this.active = true;
      this.paused = false;
      this.score = 0;
      this.level = 1;
      this.lives = 3;
      this.dashCd = 0;
      this.modeTimer = 0;
      this.chaseMode = false;
      this.floatingTexts = [];
      this.particles = [];

      this.overlay.querySelector("#sa-pm-pause-title").textContent = at("paused");
      this.overlay.querySelector("#sa-pm-resume").textContent = at("resume");
      this.overlay.querySelector("#sa-pm-restart").textContent = at("restart");
      this.overlay.querySelector("#sa-pm-quit-pause").textContent = at("exit");
      this.overlay.querySelector("#sa-pm-pause-btn-text").textContent = at("pause");
      this.overlay.querySelector("#sa-pm-hint").textContent = at("pacHint");
      this.overlay.querySelector("#sa-pm-pause-overlay").hidden = true;
      this._syncSfxIcon();

      this.overlay.hidden = false;
      setPageArcadeOpen(true);
      this.resize();
      this._loadLevel(1);
      this._updateHUD();

      window.addEventListener("keydown", this._onKeyDown);
      document.addEventListener("visibilitychange", this._onVisibility);

      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.lastTime = performance.now();
      const loop = (now) => {
        if (!this.active) return;
        const dt = Math.min(Math.max((now - this.lastTime) / 1000, 0), 0.05);
        this.lastTime = now;
        if (!this.paused) {
          this._update(dt);
        }
        this._draw(now);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.active = false;
      this.paused = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      window.removeEventListener("keydown", this._onKeyDown);
      document.removeEventListener("visibilitychange", this._onVisibility);
      this.overlay.hidden = true;
      setPageArcadeOpen(false);
    }

    setPaused(flag) {
      if (!this.active) return;
      this.paused = Boolean(flag);
      this.overlay.querySelector("#sa-pm-pause-overlay").hidden = !this.paused;
      if (!this.paused) {
        this.lastTime = performance.now();
      }
    }

    togglePause() {
      this.audio.playClick();
      this.setPaused(!this.paused);
    }

    triggerDash() {
      if (!this.active || this.paused || this.dashCd > 0) return;
      this.dashTimer = 0.42;
      this.dashCd = 4.5;
      this.audio.playDash();
      this._spawnSparks(this.pac.x, this.pac.y, "#00ffd5", 10);
      this._updateHUD();
    }

    _isWall(c, r, allowHouse) {
      if (r === this.tunnelRow && (c < 0 || c >= this.cols)) return false;
      if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return true;
      if (!allowHouse && r === 9 && c >= 8 && c <= 10) return true;
      return this.grid[r][c] === 1;
    }

    _spawnSparks(gx, gy, color, count) {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * 3.4;
        this.particles.push({
          x: gx,
          y: gy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }
    }

    _addFloat(gx, gy, text, color) {
      this.floatingTexts.push({ x: gx, y: gy, text, color, life: 0.95, maxLife: 0.95 });
    }

    _updateHUD() {
      this.overlay.querySelector("#sa-pm-score").textContent = String(this.score);
      this.overlay.querySelector("#sa-pm-lvl").textContent = String(this.level);
      this.overlay.querySelector("#sa-pm-lives").textContent = "❤️".repeat(Math.max(0, this.lives));

      const dashBtn = this.overlay.querySelector("#sa-pm-dash");
      const dashText = this.overlay.querySelector("#sa-pm-dash-text");
      if (dashBtn && dashText) {
        if (this.dashCd > 0) {
          dashBtn.disabled = true;
          dashText.textContent = `${this.dashCd.toFixed(1)}s`;
        } else {
          dashBtn.disabled = false;
          dashText.textContent = `${at("dash")} (${at("ready")})`;
        }
      }
    }

    _moveGridEntity(ent, speed, dt, allowHouse) {
      let remaining = speed * dt;
      while (remaining > 0) {
        const step = Math.min(remaining, 0.22);
        const cx = Math.floor(ent.x) + 0.5;
        const cy = Math.floor(ent.y) + 0.5;
        const nearCenter = Math.abs(ent.x - cx) < 0.14 && Math.abs(ent.y - cy) < 0.14;

        if (nearCenter && ent.nextDir && ent.nextDir !== ent.dir) {
          const nc = Math.floor(ent.x) + ent.nextDir.x;
          const nr = Math.floor(ent.y) + ent.nextDir.y;
          if (!this._isWall(nc, nr, allowHouse)) {
            ent.x = cx;
            ent.y = cy;
            ent.dir = ent.nextDir;
          }
        }

        const nextX = ent.x + ent.dir.x * step;
        const nextY = ent.y + ent.dir.y * step;
        const checkC = Math.floor(nextX + ent.dir.x * 0.42);
        const checkR = Math.floor(nextY + ent.dir.y * 0.42);

        if (this._isWall(checkC, checkR, allowHouse)) {
          ent.x = cx;
          ent.y = cy;
          break;
        }

        ent.x = nextX;
        ent.y = nextY;

        // Side Warp Tunnel between left and right
        if (Math.floor(ent.y) === this.tunnelRow) {
          if (ent.x < -0.3) ent.x = this.cols + 0.25;
          else if (ent.x > this.cols + 0.3) ent.x = -0.25;
        }
        remaining -= step;
      }
    }

    _chooseGhostDir(g) {
      const col = Math.floor(g.x);
      const row = Math.floor(g.y);
      const candidates = [DIRS.up, DIRS.left, DIRS.down, DIRS.right].filter((d) => {
        if (d.x === -g.dir.x && d.y === -g.dir.y) return false;
        const allowHouse = g.eaten || (row === 9 && col >= 8 && col <= 10) || (row === 8 && col === 9);
        return !this._isWall(col + d.x, row + d.y, allowHouse);
      });

      if (!candidates.length) {
        return { x: -g.dir.x, y: -g.dir.y, angle: 0 };
      }

      // Frightened mode: pick pseudo-random valid turn
      if (this.powerTimer > 0 && !g.eaten) {
        return candidates[Math.floor(Math.random() * candidates.length)];
      }

      // Target tile by distinct ghost personality
      let tx = this.pac.x;
      let ty = this.pac.y;

      if (g.eaten) {
        tx = 9.5;
        ty = 9.5;
      } else if (!this.chaseMode) {
        tx = g.homeX + 0.5;
        ty = g.homeY + 0.5;
      } else if (g.id === "pinky") {
        tx = this.pac.x + this.pac.dir.x * 4;
        ty = this.pac.y + this.pac.dir.y * 4;
      } else if (g.id === "inky") {
        const blinky = this.ghosts[0] || g;
        const pivotX = this.pac.x + this.pac.dir.x * 2;
        const pivotY = this.pac.y + this.pac.dir.y * 2;
        tx = pivotX + (pivotX - blinky.x);
        ty = pivotY + (pivotY - blinky.y);
      } else if (g.id === "clyde") {
        const dist = Math.hypot(g.x - this.pac.x, g.y - this.pac.y);
        if (dist < 6) {
          tx = g.homeX + 0.5;
          ty = g.homeY + 0.5;
        }
      }

      let best = candidates[0];
      let bestDist = Infinity;
      for (const d of candidates) {
        const dist = Math.hypot(col + d.x + 0.5 - tx, row + d.y + 0.5 - ty);
        if (dist < bestDist) {
          bestDist = dist;
          best = d;
        }
      }
      return best;
    }

    _update(dt) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.powerTimer > 0) {
        this.powerTimer = Math.max(0, this.powerTimer - dt);
        if (this.powerTimer === 0) this.ghostEatCombo = 0;
      }

      const prevDashCd = this.dashCd;
      if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
      if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);
      if (Math.floor(prevDashCd * 10) !== Math.floor(this.dashCd * 10)) {
        this._updateHUD();
      }

      // Scatter / Chase wave cycle
      this.modeTimer += dt;
      const cyclePos = this.modeTimer % 24;
      this.chaseMode = cyclePos >= 6;

      // Pac-Man Movement + Dash boost
      const pacSpeed = (5.4 + Math.min(1.6, (this.level - 1) * 0.25)) * (this.dashTimer > 0 ? 2.15 : 1);
      if (this.dashTimer > 0) {
        this.dashTrail.push({ x: this.pac.x, y: this.pac.y, life: 0.22 });
      }
      this._moveGridEntity(this.pac, pacSpeed, dt, false);

      this.pac.mouth += dt * 3.4 * this.pac.mouthDir;
      if (this.pac.mouth > 0.34) {
        this.pac.mouth = 0.34;
        this.pac.mouthDir = -1;
      } else if (this.pac.mouth < 0.04) {
        this.pac.mouth = 0.04;
        this.pac.mouthDir = 1;
      }

      // Eat Pellets & Power Pellets
      const pc = Math.floor(this.pac.x);
      const pr = Math.floor(this.pac.y);
      if (pr >= 0 && pr < this.rows && pc >= 0 && pc < this.cols) {
        const cell = this.grid[pr][pc];
        if (cell === 2 || cell === 3) {
          this.grid[pr][pc] = 0;
          this.pelletsLeft -= 1;
          if (cell === 3) {
            this.score += 50;
            this.powerTimer = Math.max(4.5, 8.2 - (this.level - 1) * 0.6);
            this.ghostEatCombo = 0;
            this.audio.playPellet(true);
            this._spawnSparks(pc + 0.5, pr + 0.5, "#00ffd5", 10);
          } else {
            this.score += 10;
            this.audio.playPellet(false);
          }
          this._updateHUD();

          if (this.pelletsLeft <= 0) {
            this.level += 1;
            this.score += 300 * this.level;
            this.audio.playWaveClear();
            this._addFloat(9.5, 10, `LVL ${this.level}!`, "#00ffd5");
            this._loadLevel(this.level);
            this._updateHUD();
            return;
          }
        }
      }

      // Periodic Golden Phoenix Bonus Emblem
      if (!this.bonus) {
        this.bonusTimer -= dt;
        if (this.bonusTimer <= 0) {
          this.bonus = { x: 9.5, y: 11.5, life: 10.5 };
          this.bonusTimer = 20;
        }
      } else {
        this.bonus.life -= dt;
        if (Math.hypot(this.pac.x - this.bonus.x, this.pac.y - this.bonus.y) < 0.72) {
          const pts = 500 * this.level;
          this.score += pts;
          this.audio.playBonus();
          this._spawnSparks(this.bonus.x, this.bonus.y, "#ffb21e", 16);
          this._addFloat(this.bonus.x, this.bonus.y, `+${pts} PHOENIX!`, "#ffb21e");
          this.bonus = null;
          this._updateHUD();
        } else if (this.bonus.life <= 0) {
          this.bonus = null;
        }
      }

      // Ghosts Update & Collisions
      for (const g of this.ghosts) {
        if (g.releaseTimer > 0) {
          g.releaseTimer -= dt;
          continue;
        }

        // Exit Ghost House smoothly
        if (!g.eaten && Math.floor(g.y) === 9 && g.x >= 8 && g.x <= 11) {
          g.x += (9.5 - g.x) * Math.min(1, dt * 6);
          g.y -= 3.2 * dt;
          if (g.y <= 7.55) {
            g.y = 7.5;
            g.dir = DIRS.left;
          }
          continue;
        }

        const cx = Math.floor(g.x) + 0.5;
        const cy = Math.floor(g.y) + 0.5;
        const distCenter = Math.hypot(g.x - cx, g.y - cy);
        if (distCenter < 0.14) {
          const tileKey = `${Math.floor(g.x)},${Math.floor(g.y)}`;
          if (g._lastTurnTile !== tileKey) {
            g._lastTurnTile = tileKey;
            g.x = cx;
            g.y = cy;
            g.dir = this._chooseGhostDir(g);
          }
        }

        const gSpeed = g.eaten
          ? g.speed * 1.85
          : this.powerTimer > 0
            ? g.speed * 0.62
            : g.speed;
        this._moveGridEntity(g, gSpeed, dt, g.eaten);

        // Respawn eaten eyes upon reaching house
        if (g.eaten && Math.hypot(g.x - 9.5, g.y - 9.5) < 0.7) {
          g.eaten = false;
          g.x = 9.5;
          g.y = 9.5;
          g.releaseTimer = 1.2;
        }

        // Pac-Man vs Ghost Collision
        if (!g.eaten && Math.hypot(g.x - this.pac.x, g.y - this.pac.y) < 0.62) {
          if (this.powerTimer > 0) {
            g.eaten = true;
            const comboPts = 200 * Math.pow(2, Math.min(this.ghostEatCombo, 3)); // 200 -> 400 -> 800 -> 1600
            this.ghostEatCombo += 1;
            this.score += comboPts;
            this.audio.playGhostEat(this.ghostEatCombo);
            this._spawnSparks(g.x, g.y, "#00ffd5", 14);
            this._addFloat(g.x, g.y - 0.3, `+${comboPts}`, "#00ffd5");
            this._updateHUD();
          } else if (this.invulnTimer <= 0 && this.dashTimer <= 0) {
            this.lives -= 1;
            this.audio.playPacDeath();
            this._spawnSparks(this.pac.x, this.pac.y, "#ffb21e", 18);
            this._updateHUD();
            if (this.lives <= 0) {
              const finalScore = this.score;
              const finalLvl = this.level;
              this.stop();
              this.leaderboard.open("pacman", { score: finalScore, stage: finalLvl });
              return;
            }
            this._resetPositions();
            return;
          }
        }
      }

      // Trails, Sparks & Floating Texts
      for (let i = this.dashTrail.length - 1; i >= 0; i -= 1) {
        this.dashTrail[i].life -= dt;
        if (this.dashTrail[i].life <= 0) this.dashTrail.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.y -= 1.2 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    _toPx(gx, gy) {
      return {
        x: this.offsetX + gx * this.tileSize,
        y: this.offsetY + gy * this.tileSize
      };
    }

    _draw(now) {
      const ctx = this.ctx;
      const ts = this.tileSize;
      ctx.clearRect(0, 0, this.canvasW, this.canvasH);

      // Subtle Cyber Grid Glow behind maze
      ctx.fillStyle = "#0b0416";
      ctx.fillRect(this.offsetX, this.offsetY, this.cols * ts, this.rows * ts);

      // Maze Walls & Pellets (#9B5CFF, #C9A7FF, #00FFD5)
      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          const cell = this.grid[r][c];
          const px = this.offsetX + c * ts;
          const py = this.offsetY + r * ts;

          if (cell === 1) {
            ctx.fillStyle = "rgba(155, 92, 255, 0.22)";
            ctx.strokeStyle = "#9b5cff";
            ctx.lineWidth = Math.max(1.2, ts * 0.08);
            ctx.beginPath();
            ctx.roundRect(px + 1.5, py + 1.5, ts - 3, ts - 3, Math.max(3, ts * 0.22));
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = "rgba(201, 167, 255, 0.45)";
            ctx.lineWidth = 0.8;
            ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
          } else if (cell === 2) {
            ctx.fillStyle = "#c9a7ff";
            ctx.beginPath();
            ctx.arc(px + ts * 0.5, py + ts * 0.5, Math.max(2, ts * 0.13), 0, Math.PI * 2);
            ctx.fill();
          } else if (cell === 3) {
            const pulse = 1 + Math.sin(now * 0.008) * 0.24;
            ctx.save();
            ctx.shadowBlur = 12;
            ctx.shadowColor = "#00ffd5";
            ctx.fillStyle = "#00ffd5";
            ctx.beginPath();
            ctx.arc(px + ts * 0.5, py + ts * 0.5, ts * 0.28 * pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Warp Tunnel Neon Chevrons on row 9
      const tunY = this.offsetY + (this.tunnelRow + 0.5) * ts;
      ctx.save();
      ctx.fillStyle = `rgba(0, 255, 213, ${0.45 + Math.sin(now * 0.006) * 0.35})`;
      ctx.font = `900 ${Math.max(10, Math.floor(ts * 0.55))}px Orbitron, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("«", this.offsetX + ts * 0.45, tunY);
      ctx.fillText("»", this.offsetX + (this.cols - 0.45) * ts, tunY);
      ctx.restore();

      // Golden Phoenix Bonus Emblem
      if (this.bonus) {
        const bp = this._toPx(this.bonus.x, this.bonus.y);
        const pulse = 1 + Math.sin(now * 0.01) * 0.14;
        ctx.save();
        ctx.translate(bp.x, bp.y);
        ctx.scale(pulse, pulse);
        ctx.shadowBlur = 16;
        ctx.shadowColor = "#ffb21e";
        ctx.fillStyle = "#ffb21e";
        ctx.beginPath();
        ctx.moveTo(0, -ts * 0.45);
        ctx.lineTo(ts * 0.42, -ts * 0.05);
        ctx.lineTo(ts * 0.18, ts * 0.42);
        ctx.lineTo(0, ts * 0.2);
        ctx.lineTo(-ts * 0.18, ts * 0.42);
        ctx.lineTo(-ts * 0.42, -ts * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, -ts * 0.08, ts * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dash Afterimage Trail
      for (const tr of this.dashTrail) {
        const pt = this._toPx(tr.x, tr.y);
        ctx.save();
        ctx.globalAlpha = tr.life * 2.4;
        ctx.fillStyle = "#00ffd5";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ts * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pac-Man
      const pp = this._toPx(this.pac.x, this.pac.y);
      ctx.save();
      ctx.translate(pp.x, pp.y);
      if (this.invulnTimer > 0 && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = 0.45;
      ctx.rotate(this.pac.dir.angle);
      const r = ts * 0.42;
      ctx.shadowBlur = 14;
      ctx.shadowColor = this.dashTimer > 0 || this.powerTimer > 0 ? "#00ffd5" : "#ffb21e";
      ctx.fillStyle = this.dashTimer > 0 ? "#00ffd5" : "#facc15";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, this.pac.mouth * Math.PI, Math.PI * 2 - this.pac.mouth * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4 Ghosts
      for (const g of this.ghosts) {
        const gp = this._toPx(g.x, g.y);
        const gr = ts * 0.41;
        ctx.save();
        ctx.translate(gp.x, gp.y);

        if (!g.eaten) {
          const frightened = this.powerTimer > 0;
          const flashing = frightened && this.powerTimer < 2.2 && Math.floor(now / 120) % 2 === 0;
          ctx.fillStyle = frightened ? (flashing ? "#00ffd5" : "#4c1d95") : g.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = ctx.fillStyle;
          ctx.beginPath();
          ctx.arc(0, -gr * 0.12, gr, Math.PI, 0, false);
          ctx.lineTo(gr, gr * 0.85);
          ctx.lineTo(gr * 0.33, gr * 0.55);
          ctx.lineTo(0, gr * 0.85);
          ctx.lineTo(-gr * 0.33, gr * 0.55);
          ctx.lineTo(-gr, gr * 0.85);
          ctx.closePath();
          ctx.fill();
        }

        // Eyes
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-gr * 0.32, -gr * 0.16, gr * 0.24, 0, Math.PI * 2);
        ctx.arc(gr * 0.32, -gr * 0.16, gr * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0f0717";
        ctx.beginPath();
        ctx.arc(-gr * 0.32 + g.dir.x * 1.6, -gr * 0.16 + g.dir.y * 1.6, gr * 0.11, 0, Math.PI * 2);
        ctx.arc(gr * 0.32 + g.dir.x * 1.6, -gr * 0.16 + g.dir.y * 1.6, gr * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sparks
      for (const p of this.particles) {
        const pt = this._toPx(p.x, p.y);
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Score Popups (200 -> 400 -> 800 -> 1600)
      ctx.save();
      ctx.font = `900 ${Math.max(11, Math.floor(ts * 0.62))}px Orbitron, sans-serif`;
      ctx.textAlign = "center";
      for (const ft of this.floatingTexts) {
        const pt = this._toPx(ft.x, ft.y);
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, pt.x, pt.y);
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
     6. PHOENIX SHOOTER ARCADE (FEVER + ENEMIES + TURRET BOSS + EVOLVING WINGS)
     ========================================================================== */
  const WEAPON_CATALOG = {
    plasma: { label: "⚡ PLASMA PULSE", color: "#e879f9" },
    spread: { label: "🔥 PHOENIX SPREAD", color: "#ffb21e" },
    rail: { label: "💠 PIERCING RAILGUN", color: "#00ffd5" },
    wave: { label: "☀️ SOLAR WAVE", color: "#fde047" },
    bazooka: { label: "💥 PLASMA BAZOOKA", color: "#f43f5e" }
  };
  const WEAPON_KEYS = Object.keys(WEAPON_CATALOG);

  class PhoenixShooterArcade {
    constructor(audio, leaderboard) {
      this.audio = audio;
      this.leaderboard = leaderboard;
      this.active = false;
      this.paused = false;
      this.rafId = 0;
      this.lastTime = 0;
      this.w = 360;
      this.h = 560;
      this.touchOffsetY = -55;

      // Single clean initialization (zero duplicated fields)
      this.keys = {};
      this.stars = [];
      this.bullets = [];
      this.enemyBullets = [];
      this.enemies = [];
      this.meteors = [];
      this.drops = [];
      this.particles = [];
      this.shockwaves = [];
      this.floatingTexts = [];
      this.boss = null;
      this.ship = { x: 180, y: 460, tx: 180, ty: 460, r: 18 };

      this.score = 0;
      this.wave = 1;
      this.lives = 3;
      this.maxLives = 5;
      this.shards = 25;
      this.novaCount = 1;
      this.upgrades = { power: 1, rate: 1, shield: 1, wingmen: 0 };
      this.shieldHp = 1;
      this.shieldRegenTimer = 0;
      this.weaponType = "plasma";
      this.upgradeOrbTimer = 25;
      this.weaponCrateTimer = 90;
      this.plasmaSpecialCd = 0;
      this.streak = 0;
      this.multiplier = 1;
      this.feverTimer = 0;
      this.waveClearTimer = 0;
      this.fireCd = 0;
      this.wingFireCd = 0;
      this.spawnCd = 0.6;
      this.meteorCd = 4;
      this.invulnTimer = 0;
      this.killsInWave = 0;
      this.shake = 0;

      this._buildDOM();
      this._bindEvents();
    }

    _buildDOM() {
      const mount = document.getElementById("arcade-stage-mount") || document.body;
      const overlay = document.createElement("div");
      overlay.id = "sa-phoenix-overlay";
      overlay.className = "sa-arcade-overlay";
      overlay.hidden = true;

      overlay.innerHTML = `
        <div class="sa-arc-topbar">
          <div class="sa-arc-stats" dir="ltr">
            <span class="sa-arc-pill sa-arc-pill--gold">SCORE <strong id="sa-px-score">0</strong></span>
            <span class="sa-arc-pill sa-arc-pill--cyan">W<strong id="sa-px-wave">1</strong></span>
            <span class="sa-arc-pill" id="sa-px-mult">x1</span>
            <span class="sa-arc-pill sa-arc-pill--fever" id="sa-px-fever-badge" hidden>🔥 FEVER</span>
            <span class="sa-arc-pill">💎 <strong id="sa-px-shards">25</strong></span>
            <span class="sa-arc-pill" id="sa-px-lives" aria-label="Lives">❤️❤️❤️</span>
          </div>
          <div class="sa-arc-top-actions">
            <button type="button" id="sa-px-sfx" class="sa-arc-btn" aria-label="Toggle SFX">🔊</button>
            <button type="button" id="sa-px-rank" class="sa-arc-btn sa-arc-btn--gold">🏆</button>
            <button type="button" id="sa-px-exit" class="sa-arc-btn sa-arc-btn--danger">✕</button>
          </div>
        </div>

        <div id="sa-px-boss-wrap" class="sa-boss-bar-wrap" hidden>
          <div class="sa-boss-bar-head">
            <span id="sa-px-boss-name">DREADNOUGHT BOSS</span>
            <span id="sa-px-boss-hp-text">100%</span>
          </div>
          <div class="sa-boss-track"><div id="sa-px-boss-fill" class="sa-boss-fill"></div></div>
        </div>

        <div class="sa-arc-stage" id="sa-px-stage">
          <canvas id="sa-px-canvas" class="sa-arc-canvas"></canvas>

          <div id="sa-px-banner" class="sa-banner-float" hidden>
            <div id="sa-px-banner-chip" class="sa-banner-chip"></div>
          </div>

          <!-- Pause Overlay -->
          <div id="sa-px-pause-overlay" class="sa-arc-suboverlay" hidden>
            <div class="sa-arc-panel" style="max-width:340px;text-align:center;">
              <h3 id="sa-px-pause-title">PAUSED</h3>
              <button type="button" id="sa-px-resume" class="sa-arc-btn sa-arc-btn--primary" style="width:100%;"></button>
              <button type="button" id="sa-px-restart" class="sa-arc-btn" style="width:100%;"></button>
              <button type="button" id="sa-px-quit" class="sa-arc-btn sa-arc-btn--danger" style="width:100%;"></button>
            </div>
          </div>

          <!-- Hangar Upgrade Overlay -->
          <div id="sa-px-hangar" class="sa-arc-suboverlay" hidden>
            <div class="sa-arc-panel">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div>
                  <span style="font-size:0.72rem;font-family:var(--sa-font-display);color:#00ffd5;font-weight:800;">SILENTAPEX HANGAR</span>
                  <h3 id="sa-px-hangar-title"></h3>
                </div>
                <span class="sa-arc-pill sa-arc-pill--cyan" dir="ltr">💎 <strong id="sa-px-hangar-shards">0</strong></span>
              </div>
              <div id="sa-px-hangar-grid" class="sa-hangar-grid"></div>
              <button type="button" id="sa-px-hangar-close" class="sa-arc-btn sa-arc-btn--primary" style="width:100%;"></button>
            </div>
          </div>
        </div>

        <div class="sa-px-deck">
          <div class="sa-px-meta" dir="ltr">
            <span id="sa-px-weapon-label" style="color:#fde68a;">⚡ PLASMA PULSE • LVL 1</span>
            <span id="sa-px-timers">UP+ 25s • WPN 90s</span>
          </div>
          <div class="sa-px-controls">
            <button type="button" id="sa-px-plasma-btn" class="sa-arc-btn sa-arc-btn--cyan">💥 PLASMA</button>
            <button type="button" id="sa-px-nova-btn" class="sa-arc-btn sa-arc-btn--gold">🌌 NOVA (1)</button>
            <button type="button" id="sa-px-hangar-btn" class="sa-arc-btn sa-arc-btn--primary">⚙️ Hangar</button>
            <button type="button" id="sa-px-pause-btn" class="sa-arc-btn">⏸️ Pause</button>
          </div>
        </div>
      `;

      mount.appendChild(overlay);
      this.overlay = overlay;
      this.stage = overlay.querySelector("#sa-px-stage");
      this.canvas = overlay.querySelector("#sa-px-canvas");
      this.ctx = this.canvas.getContext("2d");
    }

    _bindEvents() {
      this._onKeyDown = (e) => {
        if (!this.active) return;
        const k = e.key.toLowerCase();
        this.keys[k] = true;
        if (k === "p" || k === "escape") {
          e.preventDefault();
          if (!this.overlay.querySelector("#sa-px-hangar").hidden) {
            this.closeHangar();
          } else {
            this.togglePause();
          }
        } else if (k === "e") {
          this.triggerPlasmaBlast();
        } else if (k === "q" || k === " ") {
          e.preventDefault();
          this.triggerNova();
        }
      };

      this._onKeyUp = (e) => {
        this.keys[e.key.toLowerCase()] = false;
      };

      this._onVisibility = () => {
        if (document.hidden && this.active && !this.paused) {
          this.setPaused(true);
        }
      };

      this.resizeObserver = new ResizeObserver(() => {
        if (this.active) this.resize();
      });
      this.resizeObserver.observe(this.stage);

      // Pointer & Smart Touch Offset (-55px for touch so ship stays cleanly above player's thumb!)
      const updateTargetFromPointer = (e) => {
        if (!this.active || this.paused) return;
        const rect = this.canvas.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        const relY = e.clientY - rect.top;
        const isTouch = e.pointerType === "touch";
        const adjustedY = isTouch ? relY + this.touchOffsetY : relY;
        this.ship.tx = Math.max(22, Math.min(this.w - 22, relX));
        this.ship.ty = Math.max(46, Math.min(this.h - 26, adjustedY));
      };

      this.canvas.addEventListener("pointerdown", (e) => {
        this.canvas.setPointerCapture?.(e.pointerId);
        updateTargetFromPointer(e);
      });
      this.canvas.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse" || e.buttons > 0) {
          updateTargetFromPointer(e);
        }
      });

      this.overlay.querySelector("#sa-px-plasma-btn").addEventListener("click", () => this.triggerPlasmaBlast());
      this.overlay.querySelector("#sa-px-nova-btn").addEventListener("click", () => this.triggerNova());
      this.overlay.querySelector("#sa-px-hangar-btn").addEventListener("click", () => this.openHangar());
      this.overlay.querySelector("#sa-px-hangar-close").addEventListener("click", () => this.closeHangar());
      this.overlay.querySelector("#sa-px-pause-btn").addEventListener("click", () => this.togglePause());
      this.overlay.querySelector("#sa-px-resume").addEventListener("click", () => this.setPaused(false));
      this.overlay.querySelector("#sa-px-restart").addEventListener("click", () => this.start());
      this.overlay.querySelector("#sa-px-quit").addEventListener("click", () => this.stop());
      this.overlay.querySelector("#sa-px-exit").addEventListener("click", () => this.stop());
      this.overlay.querySelector("#sa-px-rank").addEventListener("click", () => {
        this.audio.playClick();
        this.stop();
        this.leaderboard.open("phoenix", null);
      });
      this.overlay.querySelector("#sa-px-sfx").addEventListener("click", () => {
        if (window.SilentApexContext && window.SilentApexContext.toggleSfx) {
          window.SilentApexContext.toggleSfx();
        }
        this._syncSfxIcon();
      });

      this.overlay.querySelector("#sa-px-hangar-grid").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-buy-upgrade]");
        if (!btn || btn.disabled) return;
        this.buyUpgrade(btn.getAttribute("data-buy-upgrade"), Number(btn.getAttribute("data-buy-cost")));
      });
    }

    _syncSfxIcon() {
      const btn = this.overlay.querySelector("#sa-px-sfx");
      if (btn) btn.textContent = this.audio.isEnabled() ? "🔊" : "🔇";
    }

    resize() {
      const rect = this.stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(280, Math.floor(rect.width));
      this.h = Math.max(300, Math.floor(rect.height));
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!this.stars.length) {
        this.stars = Array.from({ length: 84 }, (_, i) => {
          const layer = i % 3;
          return {
            x: Math.random() * this.w,
            y: Math.random() * this.h,
            r: layer === 2 ? 1.8 : layer === 1 ? 1.2 : 0.7,
            s: layer === 2 ? 125 : layer === 1 ? 65 : 26,
            c: layer === 2 ? "#f5d0fe" : layer === 1 ? "#c9a7ff" : "#94a3b8"
          };
        });
      }
      this.ship.x = Math.max(22, Math.min(this.w - 22, this.ship.x));
      this.ship.y = Math.max(46, Math.min(this.h - 26, this.ship.y));
    }

    start() {
      this.leaderboard.close();
      this.active = true;
      this.paused = false;
      this.keys = {};
      this.stars = [];

      // Reset EVERY game variable cleanly inside start()
      this.score = 0;
      this.wave = 1;
      this.lives = 3;
      this.shards = 25;
      this.novaCount = 1;
      this.upgrades = { power: 1, rate: 1, shield: 1, wingmen: 0 };
      this.shieldHp = 1;
      this.shieldRegenTimer = 0;
      this.weaponType = "plasma";
      this.upgradeOrbTimer = 25;
      this.weaponCrateTimer = 90;
      this.plasmaSpecialCd = 0;
      this.floatingTexts = [];
      this.streak = 0;
      this.multiplier = 1;
      this.feverTimer = 0;
      this.waveClearTimer = 0;
      this.fireCd = 0;
      this.wingFireCd = 0;
      this.spawnCd = 0.65;
      this.meteorCd = 5;
      this.invulnTimer = 1.4;
      this.killsInWave = 0;
      this.shake = 0;
      this.bullets = [];
      this.enemyBullets = [];
      this.enemies = [];
      this.meteors = [];
      this.drops = [];
      this.particles = [];
      this.shockwaves = [];
      this.boss = null;

      this.overlay.querySelector("#sa-px-pause-overlay").hidden = true;
      this.overlay.querySelector("#sa-px-hangar").hidden = true;
      this.overlay.querySelector("#sa-px-boss-wrap").hidden = true;
      this.overlay.querySelector("#sa-px-banner").hidden = true;
      this.overlay.querySelector("#sa-px-pause-title").textContent = at("paused");
      this.overlay.querySelector("#sa-px-resume").textContent = at("resume");
      this.overlay.querySelector("#sa-px-restart").textContent = at("restart");
      this.overlay.querySelector("#sa-px-quit").textContent = at("exit");
      this.overlay.querySelector("#sa-px-hangar-title").textContent = at("hangarTitle");
      this.overlay.querySelector("#sa-px-hangar-close").textContent = at("resume");
      this._syncSfxIcon();

      this.overlay.hidden = false;
      setPageArcadeOpen(true);
      this.resize();

      this.ship = {
        x: this.w * 0.5,
        y: this.h - 76,
        tx: this.w * 0.5,
        ty: this.h - 76,
        r: 18
      };
      this._updateHUD();

      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
      document.addEventListener("visibilitychange", this._onVisibility);

      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.lastTime = performance.now();
      const loop = (now) => {
        if (!this.active) return;
        const dt = Math.min(Math.max((now - this.lastTime) / 1000, 0), 0.05);
        this.lastTime = now;
        if (!this.paused) this._update(dt, now);
        this._draw(now);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.active = false;
      this.paused = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      window.removeEventListener("keydown", this._onKeyDown);
      window.removeEventListener("keyup", this._onKeyUp);
      document.removeEventListener("visibilitychange", this._onVisibility);
      clearTimeout(this._bannerTimeout);
      this.keys = {};
      this.overlay.hidden = true;
      setPageArcadeOpen(false);
    }

    setPaused(flag) {
      if (!this.active) return;
      this.paused = Boolean(flag);
      this.overlay.querySelector("#sa-px-pause-overlay").hidden = !this.paused;
      if (!this.paused) this.lastTime = performance.now();
    }

    togglePause() {
      this.audio.playClick();
      this.setPaused(!this.paused);
    }

    openHangar() {
      if (!this.active) return;
      this.audio.playClick();
      this.paused = true;
      this.overlay.querySelector("#sa-px-pause-overlay").hidden = true;
      this._renderHangar();
      this.overlay.querySelector("#sa-px-hangar").hidden = false;
    }

    closeHangar() {
      this.audio.playClick();
      this.overlay.querySelector("#sa-px-hangar").hidden = true;
      this.paused = false;
      this.lastTime = performance.now();
    }

    _renderHangar() {
      this.overlay.querySelector("#sa-px-hangar-shards").textContent = String(this.shards);
      const grid = this.overlay.querySelector("#sa-px-hangar-grid");
      const curW = WEAPON_CATALOG[this.weaponType] || WEAPON_CATALOG.plasma;
      const isAr = getLang() === "ar";

      const items = [
        {
          key: "power",
          icon: "⬆️",
          title: isAr ? "تطوير السلاح (Weapon LVL)" : "Weapon Tier (LVL 1-5)",
          desc: isAr
            ? `يرفع قوة وشكل أجنحة ${curW.label}`
            : `Evolves ${curW.label} & wing visuals`,
          lvl: this.upgrades.power,
          max: 5,
          cost: this.upgrades.power * 38
        },
        {
          key: "rate",
          icon: "⚡",
          title: isAr ? "سرعة الإطلاق (Fire Rate)" : "Fire Rate Overclock",
          desc: isAr ? "إطلاق أسرع بنسبة +18% لكل مستوى" : "+18% firing cadence per tier",
          lvl: this.upgrades.rate,
          max: 5,
          cost: this.upgrades.rate * 30
        },
        {
          key: "shield",
          icon: "🛡️",
          title: isAr ? "درع الفينيق (Energy Shield)" : "Phoenix Energy Shield",
          desc: isAr ? "درع طاقة سيان يمتص الضربات ويتجدد" : "Regenerating cyan energy barrier",
          lvl: this.upgrades.shield,
          max: 4,
          cost: this.upgrades.shield * 42
        },
        {
          key: "wingmen",
          icon: "🛸",
          title: isAr ? "طائرات مرافقة (Wingmen)" : "Wingman Drones",
          desc: isAr ? "مقاتلات مرافقة تطلق الليزر معك" : "Autonomous escort drones",
          lvl: this.upgrades.wingmen,
          max: 2,
          cost: (this.upgrades.wingmen + 1) * 65
        },
        {
          key: "nova",
          icon: "🌌",
          title: isAr ? "قنبلة الفينيق (Nova Bomb)" : "Phoenix Nova Bomb",
          desc: isAr ? "تمسح طلقات الأعداء وتضرب كل الشاشة" : "Clears enemy fire & blasts all foes",
          lvl: this.novaCount,
          max: 5,
          cost: 45
        },
        {
          key: "repair",
          icon: "❤️",
          title: isAr ? "إصلاح الهيكل (+1 حياة)" : "Hull Repair (+1 Life)",
          desc: isAr ? "استعادة قلب إضافي للمركبة" : "Restore +1 hull integrity",
          lvl: this.lives,
          max: this.maxLives,
          cost: 40
        }
      ];

      grid.innerHTML = items
        .map((it) => {
          const maxed = it.lvl >= it.max;
          const canBuy = !maxed && this.shards >= it.cost;
          return `
            <div class="sa-hangar-item">
              <div>
                <div class="sa-hangar-item-head">
                  <span>${it.icon} ${escapeHtml(it.title)}</span>
                  <span class="font-display" style="color:#c9a7ff;font-size:0.74rem;" dir="ltr">${it.lvl}/${it.max}</span>
                </div>
                <p class="sa-hangar-item-desc">${escapeHtml(it.desc)}</p>
              </div>
              <button
                type="button"
                class="sa-arc-btn ${canBuy ? "sa-arc-btn--cyan" : ""}"
                style="width:100%;min-height:40px;font-size:0.78rem;"
                data-buy-upgrade="${it.key}"
                data-buy-cost="${it.cost}"
                ${canBuy ? "" : "disabled"}
              >
                ${maxed ? "MAXED ✓" : `UPGRADE — 💎 ${it.cost}`}
              </button>
            </div>
          `;
        })
        .join("");
    }

    buyUpgrade(key, cost) {
      if (this.shards < cost) return;
      if (key === "power" && this.upgrades.power < 5) this.upgrades.power += 1;
      else if (key === "rate" && this.upgrades.rate < 5) this.upgrades.rate += 1;
      else if (key === "shield" && this.upgrades.shield < 4) {
        this.upgrades.shield += 1;
        this.shieldHp = this.upgrades.shield;
      } else if (key === "wingmen" && this.upgrades.wingmen < 2) this.upgrades.wingmen += 1;
      else if (key === "nova" && this.novaCount < 5) this.novaCount += 1;
      else if (key === "repair" && this.lives < this.maxLives) this.lives += 1;
      else return;

      this.shards -= cost;
      this.audio.playUpgrade();
      this._renderHangar();
      this._updateHUD();
    }

    triggerPlasmaBlast() {
      if (!this.active || this.paused || this.plasmaSpecialCd > 0) return;
      this.plasmaSpecialCd = 10;
      this.shake = 0.25;
      this.audio.playBossLaser();
      this.shockwaves.push({ x: this.ship.x, y: this.ship.y - 20, r: 16, maxR: 130, color: "#00ffd5", life: 0.35 });

      // Super Plasma Cannon volley (5 heavy piercing bolts)
      for (let i = -2; i <= 2; i += 1) {
        this.bullets.push({
          x: this.ship.x + i * 14,
          y: this.ship.y - 24,
          vx: i * 55,
          vy: -680,
          r: 7,
          dmg: 4 + this.upgrades.power,
          color: "#00ffd5",
          pierce: 3,
          kind: "rail"
        });
      }
      this._updateHUD();
    }

    triggerNova() {
      if (!this.active || this.paused || this.novaCount <= 0) return;
      this.novaCount -= 1;
      this.shake = 0.4;
      this.audio.playExplosion(true);
      this.enemyBullets = [];
      this.shockwaves.push({
        x: this.ship.x,
        y: this.ship.y,
        r: 20,
        maxR: Math.max(this.w, this.h),
        color: "#ffb21e",
        life: 0.55
      });

      for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
        this._damageEnemy(i, 10 + this.wave * 2);
      }
      for (let i = this.meteors.length - 1; i >= 0; i -= 1) {
        this._destroyMeteor(i);
      }
      if (this.boss) {
        this.boss.hp -= 24;
        if (this.boss.leftTurret && this.boss.leftTurret.hp > 0) this.boss.leftTurret.hp -= 12;
        if (this.boss.rightTurret && this.boss.rightTurret.hp > 0) this.boss.rightTurret.hp -= 12;
        this._checkBossDeath();
      }
      this._updateHUD();
    }

    _showBanner(text, duration) {
      const wrap = this.overlay.querySelector("#sa-px-banner");
      const chip = this.overlay.querySelector("#sa-px-banner-chip");
      if (!wrap || !chip) return;
      chip.textContent = text;
      wrap.hidden = false;
      clearTimeout(this._bannerTimeout);
      this._bannerTimeout = setTimeout(() => {
        wrap.hidden = true;
      }, duration || 1800);
    }

    _addFloat(x, y, text, color) {
      this.floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    }

    _spawnExplosion(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 190;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3,
          color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7
        });
      }
    }

    _registerKill(basePts, x, y, shardDrop) {
      this.streak += 1;
      const prevMult = this.multiplier;
      if (this.streak >= 22) this.multiplier = 5;
      else if (this.streak >= 12) this.multiplier = 3;
      else if (this.streak >= 5) this.multiplier = 2;
      else this.multiplier = 1;

      if (this.multiplier === 5 && prevMult < 5) {
        this.feverTimer = 8.5;
        this.audio.playFever();
        this._showBanner(at("fever"), 1600);
      }

      const feverMult = this.feverTimer > 0 ? 1.5 : 1;
      const gained = Math.round(basePts * this.multiplier * feverMult);
      this.score += gained;
      this.killsInWave += 1;
      this._addFloat(x, y, `+${gained}${this.multiplier > 1 ? ` x${this.multiplier}` : ""}`, this.feverTimer > 0 ? "#ffb21e" : "#00ffd5");

      if (shardDrop && Math.random() < 0.45) {
        this.drops.push({ x, y, vy: 115, kind: "shard", val: shardDrop });
      }
      this._updateHUD();
    }

    _damagePlayer() {
      if (!this.active || this.invulnTimer > 0) return;
      // Reset streak & multiplier on hit
      this.streak = 0;
      this.multiplier = 1;
      this.feverTimer = 0;

      if (this.shieldHp > 0) {
        this.shieldHp -= 1;
        this.shieldRegenTimer = 9;
        this.invulnTimer = 0.85;
        this.shake = 0.22;
        this.audio.playExplosion(false);
        this.shockwaves.push({ x: this.ship.x, y: this.ship.y, r: 10, maxR: 54, color: "#00ffd5", life: 0.3 });
        this._updateHUD();
        return;
      }

      this.lives -= 1;
      this.invulnTimer = 1.5;
      this.shake = 0.38;
      this.audio.playExplosion(true);
      this._spawnExplosion(this.ship.x, this.ship.y, "#f43f5e", 22);
      this._updateHUD();

      if (this.lives <= 0) {
        const finalScore = this.score;
        const finalWave = this.wave;
        this.stop();
        this.leaderboard.open("phoenix", { score: finalScore, stage: finalWave });
      }
    }

    _firePrimaryWeapons() {
      const pwr = this.upgrades.power;
      const wt = this.weaponType;
      const cat = WEAPON_CATALOG[wt] || WEAPON_CATALOG.plasma;
      const dmgBase = 1 + (pwr - 1) * 0.65 + (this.feverTimer > 0 ? 0.6 : 0);
      this.audio.playLaser(wt);

      if (wt === "spread") {
        const count = 2 + pwr; // 3..7 bolts
        for (let i = 0; i < count; i += 1) {
          const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
          const ang = -Math.PI / 2 + t * 0.42;
          this.bullets.push({
            x: this.ship.x + t * 10,
            y: this.ship.y - 18,
            vx: Math.cos(ang) * 560,
            vy: Math.sin(ang) * 560,
            r: 4.5,
            dmg: dmgBase * 0.72,
            color: cat.color,
            pierce: 0,
            kind: "spread"
          });
        }
      } else if (wt === "rail") {
        const lanes = pwr >= 4 ? [-10, 10] : [0];
        for (const lx of lanes) {
          this.bullets.push({
            x: this.ship.x + lx,
            y: this.ship.y - 24,
            vx: 0,
            vy: -880,
            r: 5,
            dmg: dmgBase * 1.65,
            color: cat.color,
            pierce: 2 + Math.floor(pwr / 2),
            kind: "rail"
          });
        }
      } else if (wt === "wave") {
        this.bullets.push({
          x: this.ship.x,
          y: this.ship.y - 20,
          vx: 0,
          vy: -520,
          r: 14 + pwr * 4,
          dmg: dmgBase * 1.15,
          color: cat.color,
          pierce: 1,
          kind: "wave"
        });
      } else if (wt === "bazooka") {
        const count = pwr >= 4 ? 2 : 1;
        for (let i = 0; i < count; i += 1) {
          const ox = count === 2 ? (i === 0 ? -12 : 12) : 0;
          this.bullets.push({
            x: this.ship.x + ox,
            y: this.ship.y - 20,
            vx: ox * 1.8,
            vy: -430,
            r: 7.5,
            dmg: dmgBase * 2.1,
            color: cat.color,
            pierce: 0,
            splash: 56 + pwr * 8,
            kind: "bazooka"
          });
        }
      } else {
        // Plasma Pulse (scales from 1 to 5 crisp neon lanes)
        const offsets =
          pwr === 1
            ? [0]
            : pwr === 2
              ? [-9, 9]
              : pwr === 3
                ? [-13, 0, 13]
                : pwr === 4
                  ? [-17, -6, 6, 17]
                  : [-22, -11, 0, 11, 22];
        for (const ox of offsets) {
          this.bullets.push({
            x: this.ship.x + ox,
            y: this.ship.y - 18,
            vx: ox * 2.2,
            vy: -640,
            r: 4.5,
            dmg: dmgBase * 0.88,
            color: this.feverTimer > 0 ? "#ffb21e" : cat.color,
            pierce: 0,
            kind: "plasma"
          });
        }
      }
    }

    _spawnEnemy() {
      const roll = Math.random();
      const x = 30 + Math.random() * (this.w - 60);
      const hpScale = 1 + (this.wave - 1) * 0.28;

      if (roll < 0.24 && this.wave >= 1) {
        // Kamikaze Diver
        this.enemies.push({
          kind: "kamikaze",
          x,
          y: -24,
          vx: 0,
          vy: 145 + this.wave * 12,
          r: 16,
          hp: Math.ceil(2 * hpScale),
          maxHp: Math.ceil(2 * hpScale),
          lockTimer: 0.65,
          diving: false,
          color: "#f43f5e",
          pts: 140
        });
      } else if (roll < 0.48 && this.wave >= 1) {
        // Laser Sniper with Telegraph Warning Line
        this.enemies.push({
          kind: "sniper",
          x,
          y: -24,
          targetY: 74 + Math.random() * 65,
          vx: 0,
          vy: 120,
          r: 17,
          hp: Math.ceil(3 * hpScale),
          maxHp: Math.ceil(3 * hpScale),
          aimTimer: 1.2,
          aimAngle: Math.PI / 2,
          state: "enter",
          color: "#00ffd5",
          pts: 180
        });
      } else if (roll < 0.72) {
        // Armored Shield Ship
        this.enemies.push({
          kind: "shielded",
          x,
          y: -28,
          vx: (Math.random() - 0.5) * 55,
          vy: 62 + this.wave * 5,
          r: 22,
          shieldHp: Math.ceil(3 * hpScale),
          maxShieldHp: Math.ceil(3 * hpScale),
          hp: Math.ceil(4 * hpScale),
          maxHp: Math.ceil(4 * hpScale),
          shootCd: 1.5,
          color: "#9b5cff",
          pts: 220
        });
      } else {
        // Standard Scout Drone
        this.enemies.push({
          kind: "scout",
          x,
          y: -22,
          vx: (Math.random() - 0.5) * 80,
          vy: 88 + this.wave * 8,
          r: 16,
          hp: Math.ceil(2 * hpScale),
          maxHp: Math.ceil(2 * hpScale),
          shootCd: 1.4 + Math.random(),
          color: "#c9a7ff",
          pts: 110
        });
      }
    }

    _spawnMeteor() {
      const fromLeft = Math.random() < 0.5;
      this.meteors.push({
        x: fromLeft ? -24 : this.w + 24,
        y: 40 + Math.random() * (this.h * 0.45),
        vx: (fromLeft ? 1 : -1) * (65 + Math.random() * 65),
        vy: 55 + Math.random() * 50,
        r: 16 + Math.random() * 10,
        hp: 3 + this.wave,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.5
      });
    }

    _spawnBoss() {
      const maxHp = 60 + this.wave * 28;
      const tHp = 18 + this.wave * 8;
      this.boss = {
        x: this.w * 0.5,
        y: -80,
        targetY: 96,
        vx: 92 + this.wave * 8,
        r: 44,
        hp: maxHp,
        maxHp,
        leftTurret: { ox: -54, oy: 12, hp: tHp, maxHp: tHp, cd: 1.1 },
        rightTurret: { ox: 54, oy: 12, hp: tHp, maxHp: tHp, cd: 1.5 },
        beamState: "idle", // idle | charge | fire
        beamTimer: 3.4,
        coreCd: 1.4
      };
      this.overlay.querySelector("#sa-px-boss-wrap").hidden = false;
      this.overlay.querySelector("#sa-px-boss-name").textContent = `APEX DREADNOUGHT • W${this.wave}`;
      this._showBanner(at("bossIncoming"), 2100);
      this.audio.playBossLaser();
    }

    _damageEnemy(idx, dmg) {
      const e = this.enemies[idx];
      if (!e) return;
      if (e.kind === "shielded" && e.shieldHp > 0) {
        e.shieldHp -= dmg;
        this._spawnExplosion(e.x, e.y, "#00ffd5", 5);
        if (e.shieldHp <= 0) {
          this.shockwaves.push({ x: e.x, y: e.y, r: 10, maxR: 46, color: "#00ffd5", life: 0.28 });
        }
        return;
      }
      e.hp -= dmg;
      if (e.hp <= 0) {
        this._spawnExplosion(e.x, e.y, e.color, 12);
        this.audio.playExplosion(false);
        this._registerKill(e.pts, e.x, e.y, e.kind === "shielded" ? 10 : 6);
        this.enemies.splice(idx, 1);
      }
    }

    _destroyMeteor(idx) {
      const m = this.meteors[idx];
      if (!m) return;
      this._spawnExplosion(m.x, m.y, "#ffb21e", 10);
      this.audio.playExplosion(false);
      this.score += 75 * this.multiplier;
      this.drops.push({ x: m.x, y: m.y, vy: 110, kind: "shard", val: 8 });
      this.meteors.splice(idx, 1);
    }

    _checkBossDeath() {
      if (!this.boss || this.boss.hp > 0) return;
      this._spawnExplosion(this.boss.x, this.boss.y, "#ffb21e", 38);
      this.shockwaves.push({ x: this.boss.x, y: this.boss.y, r: 20, maxR: 220, color: "#ffb21e", life: 0.55 });
      this.audio.playExplosion(true);
      this._registerKill(1200 + this.wave * 300, this.boss.x, this.boss.y, 28);
      this.shards += 35;
      this.boss = null;
      this.overlay.querySelector("#sa-px-boss-wrap").hidden = true;
      this._triggerWaveClear();
    }

    _triggerWaveClear() {
      const waveBonus = 250 * this.wave + this.streak * 15;
      this.score += waveBonus;
      this.waveClearTimer = 2.0;
      this.enemyBullets = [];
      this.audio.playWaveClear();
      this._showBanner(`${at("waveClear")} ${this.wave}! +${waveBonus} ${at("bonus")}`, 1900);
      this._spawnMeteor();
      this._updateHUD();
    }

    _updateHUD() {
      this.overlay.querySelector("#sa-px-score").textContent = String(this.score);
      this.overlay.querySelector("#sa-px-wave").textContent = String(this.wave);
      this.overlay.querySelector("#sa-px-shards").textContent = String(this.shards);
      this.overlay.querySelector("#sa-px-lives").textContent = "❤️".repeat(Math.max(0, this.lives));

      const multEl = this.overlay.querySelector("#sa-px-mult");
      if (multEl) {
        multEl.textContent = `x${this.multiplier}`;
        multEl.classList.toggle("sa-arc-pill--gold", this.multiplier >= 3);
      }

      const feverBadge = this.overlay.querySelector("#sa-px-fever-badge");
      if (feverBadge) feverBadge.hidden = this.feverTimer <= 0;

      const curW = WEAPON_CATALOG[this.weaponType] || WEAPON_CATALOG.plasma;
      const wLabel = this.overlay.querySelector("#sa-px-weapon-label");
      if (wLabel) {
        wLabel.textContent = `${curW.label} • LVL ${this.upgrades.power}`;
        wLabel.style.color = curW.color;
      }

      const timersEl = this.overlay.querySelector("#sa-px-timers");
      if (timersEl) {
        timersEl.textContent = `UP+ ${Math.ceil(this.upgradeOrbTimer)}s • WPN ${Math.ceil(this.weaponCrateTimer)}s`;
      }

      const plasmaBtn = this.overlay.querySelector("#sa-px-plasma-btn");
      if (plasmaBtn) {
        plasmaBtn.disabled = this.plasmaSpecialCd > 0;
        plasmaBtn.textContent =
          this.plasmaSpecialCd > 0
            ? `💥 ${this.plasmaSpecialCd.toFixed(0)}s`
            : `💥 ${at("plasma")}`;
      }

      const novaBtn = this.overlay.querySelector("#sa-px-nova-btn");
      if (novaBtn) {
        novaBtn.disabled = this.novaCount <= 0;
        novaBtn.textContent = `🌌 ${at("nova")} (${this.novaCount})`;
      }

      if (this.boss) {
        const pct = Math.max(0, Math.round((this.boss.hp / this.boss.maxHp) * 100));
        this.overlay.querySelector("#sa-px-boss-fill").style.width = `${pct}%`;
        this.overlay.querySelector("#sa-px-boss-hp-text").textContent = `${pct}%`;
      }
    }

    _update(dt) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.feverTimer > 0) {
        this.feverTimer = Math.max(0, this.feverTimer - dt);
        if (this.feverTimer === 0) this._updateHUD();
      }

      if (this.shieldHp < this.upgrades.shield) {
        this.shieldRegenTimer -= dt;
        if (this.shieldRegenTimer <= 0) {
          this.shieldHp += 1;
          this.shieldRegenTimer = 10;
        }
      }

      // Cooldowns & timed drops (UP+ 25s / WPN Crate 90s)
      const prevSec = Math.ceil(this.plasmaSpecialCd) + Math.ceil(this.upgradeOrbTimer);
      if (this.plasmaSpecialCd > 0) this.plasmaSpecialCd = Math.max(0, this.plasmaSpecialCd - dt);
      this.upgradeOrbTimer -= dt;
      this.weaponCrateTimer -= dt;
      if (this.upgradeOrbTimer <= 0) {
        this.upgradeOrbTimer = 25;
        this.drops.push({ x: 36 + Math.random() * (this.w - 72), y: -18, vy: 95, kind: "up" });
      }
      if (this.weaponCrateTimer <= 0) {
        this.weaponCrateTimer = 90;
        this.drops.push({ x: 36 + Math.random() * (this.w - 72), y: -18, vy: 90, kind: "crate" });
      }
      if (Math.ceil(this.plasmaSpecialCd) + Math.ceil(this.upgradeOrbTimer) !== prevSec) {
        this._updateHUD();
      }

      // Parallax Stars
      const speedMult = this.feverTimer > 0 ? 1.8 : 1;
      for (const s of this.stars) {
        s.y += s.s * speedMult * dt;
        if (s.y > this.h + 4) {
          s.y = -4;
          s.x = Math.random() * this.w;
        }
      }

      // Keyboard steering + Smooth pointer tracking
      const kbSpeed = 370;
      if (this.keys.arrowleft || this.keys.a) this.ship.tx -= kbSpeed * dt;
      if (this.keys.arrowright || this.keys.d) this.ship.tx += kbSpeed * dt;
      if (this.keys.arrowup || this.keys.w) this.ship.ty -= kbSpeed * dt;
      if (this.keys.arrowdown || this.keys.s) this.ship.ty += kbSpeed * dt;
      this.ship.tx = Math.max(22, Math.min(this.w - 22, this.ship.tx));
      this.ship.ty = Math.max(46, Math.min(this.h - 26, this.ship.ty));

      this.ship.x += (this.ship.tx - this.ship.x) * Math.min(1, dt * 16);
      this.ship.y += (this.ship.ty - this.ship.y) * Math.min(1, dt * 16);

      // Auto-fire primary weapons & wingmen
      const baseCadence = Math.max(0.085, 0.26 * Math.pow(0.84, this.upgrades.rate - 1));
      const cadence = this.feverTimer > 0 ? baseCadence * 0.72 : baseCadence;
      this.fireCd -= dt;
      if (this.fireCd <= 0) {
        this.fireCd = cadence;
        this._firePrimaryWeapons();
      }

      if (this.upgrades.wingmen > 0) {
        this.wingFireCd -= dt;
        if (this.wingFireCd <= 0) {
          this.wingFireCd = 0.42;
          const sides = this.upgrades.wingmen === 2 ? [-36, 36] : [-36];
          for (const sx of sides) {
            this.bullets.push({
              x: this.ship.x + sx,
              y: this.ship.y + 4,
              vx: 0,
              vy: -600,
              r: 3.5,
              dmg: 1,
              color: "#00ffd5",
              pierce: 0,
              kind: "plasma"
            });
          }
        }
      }

      // Wave Transition & Spawning
      if (this.waveClearTimer > 0) {
        this.waveClearTimer -= dt;
        if (this.waveClearTimer <= 0) {
          this.wave += 1;
          this.killsInWave = 0;
          this.spawnCd = 0.6;
          this._updateHUD();
        }
      } else {
        // Meteors drift occasionally
        this.meteorCd -= dt;
        if (this.meteorCd <= 0) {
          this.meteorCd = 5.5 + Math.random() * 4;
          this._spawnMeteor();
        }

        const waveTargetKills = 10 + this.wave * 3;
        const isBossWave = this.wave % 2 === 0;

        if (!this.boss) {
          if (this.killsInWave >= waveTargetKills) {
            if (isBossWave) {
              this._spawnBoss();
            } else {
              this._triggerWaveClear();
            }
          } else {
            this.spawnCd -= dt;
            if (this.spawnCd <= 0 && this.enemies.length < 7 + Math.min(5, this.wave)) {
              this.spawnCd = Math.max(0.42, 1.25 - this.wave * 0.08);
              this._spawnEnemy();
            }
          }
        }
      }

      // Update Boss (Destructible Side Turrets + Telegraphed Wide Beam)
      if (this.boss) {
        const b = this.boss;
        if (b.y < b.targetY) {
          b.y += 110 * dt;
        } else {
          if (b.beamState !== "fire") {
            b.x += b.vx * dt;
            if (b.x < 70 || b.x > this.w - 70) b.vx *= -1;
          }

          // Side turrets fire aimed bolts while alive
          for (const tur of [b.leftTurret, b.rightTurret]) {
            if (tur.hp > 0) {
              tur.cd -= dt;
              if (tur.cd <= 0) {
                tur.cd = 1.45;
                const tx = b.x + tur.ox;
                const ty = b.y + tur.oy;
                const ang = Math.atan2(this.ship.y - ty, this.ship.x - tx);
                this.enemyBullets.push({
                  x: tx,
                  y: ty,
                  vx: Math.cos(ang) * 260,
                  vy: Math.sin(ang) * 260,
                  r: 5,
                  color: "#ffb21e"
                });
              }
            }
          }

          // Core spreads
          b.coreCd -= dt;
          if (b.coreCd <= 0 && b.beamState === "idle") {
            b.coreCd = 1.85;
            for (let a = -2; a <= 2; a += 1) {
              const ang = Math.PI / 2 + a * 0.22;
              this.enemyBullets.push({
                x: b.x,
                y: b.y + 32,
                vx: Math.cos(ang) * 230,
                vy: Math.sin(ang) * 230,
                r: 5.5,
                color: "#f43f5e"
              });
            }
          }

          // Telegraphed Wide Boss Laser Beam state machine
          b.beamTimer -= dt;
          if (b.beamState === "idle" && b.beamTimer <= 0) {
            b.beamState = "charge";
            b.beamTimer = 1.15;
            this.audio.playBossLaser();
          } else if (b.beamState === "charge" && b.beamTimer <= 0) {
            b.beamState = "fire";
            b.beamTimer = 1.25;
            this.shake = 0.22;
          } else if (b.beamState === "fire") {
            if (Math.abs(this.ship.x - b.x) < 34 && this.ship.y > b.y) {
              this._damagePlayer();
              if (!this.active) return;
            }
            if (b.beamTimer <= 0) {
              b.beamState = "idle";
              b.beamTimer = 4.2;
            }
          }
        }
      }

      // Update Enemies
      for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
        const e = this.enemies[i];

        if (e.kind === "kamikaze") {
          if (!e.diving) {
            e.y += e.vy * 0.45 * dt;
            e.x += (this.ship.x - e.x) * Math.min(1, dt * 3);
            e.lockTimer -= dt;
            if (e.lockTimer <= 0) {
              e.diving = true;
              const ang = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
              e.vx = Math.cos(ang) * (310 + this.wave * 18);
              e.vy = Math.sin(ang) * (310 + this.wave * 18);
            }
          } else {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
          }
        } else if (e.kind === "sniper") {
          if (e.state === "enter") {
            e.y += e.vy * dt;
            if (e.y >= e.targetY) {
              e.state = "aim";
              e.aimTimer = 0.9;
            }
          } else if (e.state === "aim") {
            e.aimAngle = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
            e.aimTimer -= dt;
            if (e.aimTimer <= 0) {
              this.enemyBullets.push({
                x: e.x,
                y: e.y + 12,
                vx: Math.cos(e.aimAngle) * 520,
                vy: Math.sin(e.aimAngle) * 520,
                r: 5,
                color: "#00ffd5"
              });
              e.state = "drift";
            }
          } else {
            e.y += 95 * dt;
          }
        } else {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.x < 22 || e.x > this.w - 22) e.vx *= -1;
          e.shootCd -= dt;
          if (e.shootCd <= 0) {
            e.shootCd = e.kind === "shielded" ? 1.8 : 2.1;
            this.enemyBullets.push({
              x: e.x,
              y: e.y + e.r,
              vx: 0,
              vy: 260 + this.wave * 12,
              r: 4.5,
              color: "#e879f9"
            });
          }
        }

        if (Math.hypot(e.x - this.ship.x, e.y - this.ship.y) < e.r + this.ship.r - 4) {
          this._damagePlayer();
          if (!this.active) return;
          this._spawnExplosion(e.x, e.y, e.color, 10);
          this.enemies.splice(i, 1);
          continue;
        }
        if (e.y > this.h + 40 || e.x < -50 || e.x > this.w + 50) {
          this.enemies.splice(i, 1);
        }
      }

      // Update Meteors
      for (let i = this.meteors.length - 1; i >= 0; i -= 1) {
        const m = this.meteors[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.rot += m.vrot * dt;
        if (Math.hypot(m.x - this.ship.x, m.y - this.ship.y) < m.r + this.ship.r - 5) {
          this._damagePlayer();
          if (!this.active) return;
          this._destroyMeteor(i);
          continue;
        }
        if (m.y > this.h + 50 || m.x < -60 || m.x > this.w + 60) {
          this.meteors.splice(i, 1);
        }
      }

      // Update Player Bullets & Hits
      for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
        const b = this.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -30 || b.x < -30 || b.x > this.w + 30) {
          this.bullets.splice(i, 1);
          continue;
        }

        let consumed = false;

        // Check Boss & Side Turrets
        if (this.boss) {
          for (const tur of [this.boss.leftTurret, this.boss.rightTurret]) {
            if (tur.hp > 0) {
              const tx = this.boss.x + tur.ox;
              const ty = this.boss.y + tur.oy;
              if (Math.hypot(b.x - tx, b.y - ty) < 18 + b.r) {
                tur.hp -= b.dmg;
                this._spawnExplosion(b.x, b.y, "#ffb21e", 4);
                if (tur.hp <= 0) {
                  this._spawnExplosion(tx, ty, "#ffb21e", 18);
                  this.audio.playExplosion(true);
                  this._registerKill(400, tx, ty, 15);
                }
                consumed = true;
                break;
              }
            }
          }
          if (!consumed && Math.hypot(b.x - this.boss.x, b.y - this.boss.y) < this.boss.r + b.r) {
            this.boss.hp -= b.dmg;
            this._spawnExplosion(b.x, b.y, b.color, 4);
            this._updateHUD();
            this._checkBossDeath();
            consumed = true;
          }
        }

        // Check Enemies
        if (!consumed) {
          for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
            const e = this.enemies[j];
            if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
              if (b.splash) {
                this.shockwaves.push({ x: b.x, y: b.y, r: 8, maxR: b.splash, color: "#f43f5e", life: 0.25 });
                for (let k = this.enemies.length - 1; k >= 0; k -= 1) {
                  if (Math.hypot(this.enemies[k].x - b.x, this.enemies[k].y - b.y) <= b.splash) {
                    this._damageEnemy(k, b.dmg);
                  }
                }
              } else {
                this._damageEnemy(j, b.dmg);
              }
              if (b.pierce > 0) {
                b.pierce -= 1;
              } else {
                consumed = true;
              }
              break;
            }
          }
        }

        // Check Meteors
        if (!consumed) {
          for (let mIdx = this.meteors.length - 1; mIdx >= 0; mIdx -= 1) {
            const m = this.meteors[mIdx];
            if (Math.hypot(b.x - m.x, b.y - m.y) < m.r + b.r) {
              m.hp -= b.dmg;
              if (m.hp <= 0) this._destroyMeteor(mIdx);
              if (b.pierce > 0) b.pierce -= 1;
              else consumed = true;
              break;
            }
          }
        }

        if (consumed) this.bullets.splice(i, 1);
      }

      // Enemy Bullets
      for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
        const eb = this.enemyBullets[i];
        eb.x += eb.vx * dt;
        eb.y += eb.vy * dt;
        if (Math.hypot(eb.x - this.ship.x, eb.y - this.ship.y) < eb.r + this.ship.r - 4) {
          this.enemyBullets.splice(i, 1);
          this._damagePlayer();
          if (!this.active) return;
          continue;
        }
        if (eb.y > this.h + 24 || eb.y < -24 || eb.x < -24 || eb.x > this.w + 24) {
          this.enemyBullets.splice(i, 1);
        }
      }

      // Drops (Shards, UP+ Orb, WPN Swap Crate)
      for (let i = this.drops.length - 1; i >= 0; i -= 1) {
        const d = this.drops[i];
        d.y += d.vy * dt;
        if (Math.hypot(d.x - this.ship.x, d.y - this.ship.y) < 28) {
          if (d.kind === "shard") {
            this.shards += d.val || 6;
            this.audio.playPellet(false);
          } else if (d.kind === "up") {
            if (this.upgrades.power < 5) {
              this.upgrades.power += 1;
              this._addFloat(this.ship.x, this.ship.y - 24, `WEAPON LVL ${this.upgrades.power}!`, "#00ffd5");
            } else {
              this.shards += 25;
              this._addFloat(this.ship.x, this.ship.y - 24, "+25 SHARDS!", "#00ffd5");
            }
            this.audio.playUpgrade();
          } else if (d.kind === "crate") {
            const nextIdx = (WEAPON_KEYS.indexOf(this.weaponType) + 1) % WEAPON_KEYS.length;
            this.weaponType = WEAPON_KEYS[nextIdx];
            const cat = WEAPON_CATALOG[this.weaponType];
            this._addFloat(this.ship.x, this.ship.y - 24, cat.label, cat.color);
            this.audio.playBonus();
          }
          this.drops.splice(i, 1);
          this._updateHUD();
          continue;
        }
        if (d.y > this.h + 30) this.drops.splice(i, 1);
      }

      // Particles, Shockwaves & Floating Texts
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = this.shockwaves[i];
        sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 8);
        sw.life -= dt;
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.y -= 36 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    _drawShip(ctx, now) {
      const s = this.ship;
      const lvl = this.upgrades.power;
      const wColor = (WEAPON_CATALOG[this.weaponType] || WEAPON_CATALOG.plasma).color;

      ctx.save();
      const sx = this.shake > 0 ? (Math.random() - 0.5) * 7 : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * 7 : 0;
      ctx.translate(s.x + sx, s.y + sy);
      if (this.invulnTimer > 0 && Math.floor(now / 80) % 2 === 0) ctx.globalAlpha = 0.45;

      // Phoenix Fever Fiery Aura
      if (this.feverTimer > 0) {
        ctx.save();
        ctx.shadowBlur = 24;
        ctx.shadowColor = "#ffb21e";
        ctx.strokeStyle = "rgba(255, 178, 30, 0.78)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 28 + Math.sin(now * 0.02) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Thruster Flames (scales with LVL)
      const flameH = 12 + Math.sin(now * 0.04) * 4 + lvl * 2;
      ctx.fillStyle = this.feverTimer > 0 ? "#ffb21e" : "#00ffd5";
      ctx.beginPath();
      ctx.moveTo(-5, 16);
      ctx.lineTo(0, 16 + flameH);
      ctx.lineTo(5, 16);
      ctx.closePath();
      ctx.fill();
      if (lvl >= 3) {
        for (const ox of [-14, 14]) {
          ctx.beginPath();
          ctx.moveTo(ox - 3, 14);
          ctx.lineTo(ox, 14 + flameH * 0.75);
          ctx.lineTo(ox + 3, 14);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Evolving Wing Geometry (LVL 1 -> LVL 5)
      if (lvl >= 5) {
        // Apex Sovereign Outer Golden-Cyan Wing Blades
        ctx.fillStyle = "#ffb21e";
        ctx.beginPath();
        ctx.moveTo(-20, 4);
        ctx.lineTo(-34, 16);
        ctx.lineTo(-26, 20);
        ctx.lineTo(-14, 12);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(20, 4);
        ctx.lineTo(34, 16);
        ctx.lineTo(26, 20);
        ctx.lineTo(14, 12);
        ctx.closePath();
        ctx.fill();
      }
      if (lvl >= 4) {
        // Swept Neon Wing Fins
        ctx.strokeStyle = wColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-26, 12);
        ctx.lineTo(-10, -8);
        ctx.moveTo(26, 12);
        ctx.lineTo(10, -8);
        ctx.stroke();
      }
      if (lvl >= 2) {
        // Extended Swept Violet Wings
        ctx.fillStyle = "#7c3aed";
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(22 + lvl * 2, 14);
        ctx.lineTo(12, 16);
        ctx.lineTo(0, 8);
        ctx.lineTo(-12, 16);
        ctx.lineTo(-(22 + lvl * 2), 14);
        ctx.closePath();
        ctx.fill();
      }
      if (lvl >= 3) {
        // Forward Cyber Canards
        ctx.fillStyle = "#c9a7ff";
        ctx.beginPath();
        ctx.moveTo(-7, -8);
        ctx.lineTo(-16, -2);
        ctx.lineTo(-8, 1);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(7, -8);
        ctx.lineTo(16, -2);
        ctx.lineTo(8, 1);
        ctx.closePath();
        ctx.fill();
      }

      // Main Phoenix Fuselage Core
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#9b5cff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(14, 12);
      ctx.lineTo(0, 6);
      ctx.lineTo(-14, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cockpit Glow
      ctx.fillStyle = wColor;
      ctx.beginPath();
      ctx.ellipse(0, -4, 3.6, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Active Energy Shield Bubble
      if (this.shieldHp > 0) {
        ctx.strokeStyle = "rgba(0, 255, 213, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Escort Wingmen Drones
      if (this.upgrades.wingmen > 0) {
        const sides = this.upgrades.wingmen === 2 ? [-36, 36] : [-36];
        for (const ox of sides) {
          ctx.fillStyle = "#00ffd5";
          ctx.beginPath();
          ctx.moveTo(ox, -4);
          ctx.lineTo(ox + 6, 10);
          ctx.lineTo(ox - 6, 10);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.restore();
    }

    _draw(now) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);

      // Deep Cosmic Starfield
      for (const s of this.stars) {
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shockwaves
      for (const sw of this.shockwaves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.life * 2);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Meteors
      for (const m of this.meteors) {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rot);
        ctx.fillStyle = "#4c1d95";
        ctx.strokeStyle = "#ffb21e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 7; i += 1) {
          const ang = (Math.PI * 2 * i) / 7;
          const rad = m.r * (i % 2 === 0 ? 1 : 0.78);
          if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Enemies (with Sniper Laser Telegraph & Shielded Bubble)
      for (const e of this.enemies) {
        if (e.kind === "sniper" && e.state === "aim") {
          ctx.save();
          ctx.strokeStyle = `rgba(0, 255, 213, ${0.45 + Math.sin(now * 0.03) * 0.35})`;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.aimAngle) * 700, e.y + Math.sin(e.aimAngle) * 700);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.fillStyle = e.color;
        ctx.beginPath();
        if (e.kind === "kamikaze") {
          ctx.moveTo(0, e.r + 4);
          ctx.lineTo(e.r, -e.r);
          ctx.lineTo(0, -e.r * 0.4);
          ctx.lineTo(-e.r, -e.r);
        } else {
          ctx.moveTo(0, e.r);
          ctx.lineTo(e.r, -e.r * 0.4);
          ctx.lineTo(e.r * 0.5, -e.r);
          ctx.lineTo(-e.r * 0.5, -e.r);
          ctx.lineTo(-e.r, -e.r * 0.4);
        }
        ctx.closePath();
        ctx.fill();

        if (e.kind === "shielded" && e.shieldHp > 0) {
          ctx.strokeStyle = "#00ffd5";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, e.r + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Boss with Destructible Side Turrets & Telegraphed Wide Beam
      if (this.boss) {
        const b = this.boss;
        // Beam Telegraph or Fire
        if (b.beamState === "charge") {
          ctx.save();
          ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + Math.sin(now * 0.04) * 0.12})`;
          ctx.fillRect(b.x - 32, b.y + 24, 64, this.h);
          ctx.strokeStyle = "#ffb21e";
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(b.x - 32, b.y + 24, 64, this.h);
          ctx.restore();
        } else if (b.beamState === "fire") {
          ctx.save();
          const grad = ctx.createLinearGradient(b.x - 34, 0, b.x + 34, 0);
          grad.addColorStop(0, "rgba(155, 92, 255, 0.2)");
          grad.addColorStop(0.5, "#ffffff");
          grad.addColorStop(1, "rgba(0, 255, 213, 0.2)");
          ctx.fillStyle = grad;
          ctx.fillRect(b.x - 34, b.y + 24, 68, this.h);
          ctx.restore();
        }

        // Boss Hull
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = "#3b144b";
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 42);
        ctx.lineTo(54, 10);
        ctx.lineTo(44, -36);
        ctx.lineTo(-44, -36);
        ctx.lineTo(-54, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Boss Glowing Core
        ctx.fillStyle = b.beamState === "charge" ? "#ffb21e" : "#00ffd5";
        ctx.beginPath();
        ctx.arc(0, 4, 14, 0, Math.PI * 2);
        ctx.fill();

        // Destructible Side Turrets + HP Bars
        for (const tur of [b.leftTurret, b.rightTurret]) {
          if (tur.hp > 0) {
            ctx.fillStyle = "#9b5cff";
            ctx.strokeStyle = "#ffb21e";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(tur.ox, tur.oy, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(tur.ox - 14, tur.oy - 22, 28, 4);
            ctx.fillStyle = "#00ffd5";
            ctx.fillRect(tur.ox - 14, tur.oy - 22, 28 * Math.max(0, tur.hp / tur.maxHp), 4);
          }
        }
        ctx.restore();
      }

      // Drops
      for (const d of this.drops) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.font = "900 11px Orbitron, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (d.kind === "shard") {
          ctx.fillStyle = "#00ffd5";
          ctx.beginPath();
          ctx.moveTo(0, -8);
          ctx.lineTo(7, 0);
          ctx.lineTo(0, 8);
          ctx.lineTo(-7, 0);
          ctx.closePath();
          ctx.fill();
        } else if (d.kind === "up") {
          ctx.fillStyle = "#7c3aed";
          ctx.strokeStyle = "#00ffd5";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.fillText("UP+", 0, 1);
        } else {
          ctx.fillStyle = "#ffb21e";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-15, -12, 30, 24, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#14071d";
          ctx.fillText("WPN", 0, 1);
        }
        ctx.restore();
      }

      // Player Bullets (Evolving visual styles)
      for (const b of this.bullets) {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = b.color;
        if (b.kind === "rail") {
          ctx.fillRect(b.x - 2.5, b.y - 16, 5, 28);
        } else if (b.kind === "wave") {
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y + 8, b.r, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Enemy Bullets
      for (const eb of this.enemyBullets) {
        ctx.fillStyle = eb.color;
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player Ship
      this._drawShip(ctx, now);

      // Explosion Particles
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Texts
      ctx.save();
      ctx.font = "900 12px Orbitron, sans-serif";
      ctx.textAlign = "center";
      for (const ft of this.floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
     7. BOOTSTRAP & PUBLIC LAUNCH API
     ========================================================================== */
  injectArcadeStyles();

  const audio = new ArcadeAudioFX();
  let pacman = null;
  let phoenix = null;

  const leaderboard = new ArcadeLeaderboard(audio, (gameType) => {
    launch(gameType);
  });

  function launch(action) {
    if (action === "pacman") {
      if (phoenix && phoenix.active) phoenix.stop();
      if (!pacman) pacman = new PacManArcade(audio, leaderboard);
      pacman.start();
    } else if (action === "phoenix") {
      if (pacman && pacman.active) pacman.stop();
      if (!phoenix) phoenix = new PhoenixShooterArcade(audio, leaderboard);
      phoenix.start();
    } else if (action === "leaderboard") {
      if (pacman && pacman.active) pacman.stop();
      if (phoenix && phoenix.active) phoenix.stop();
      leaderboard.open("pacman", null);
    }
  }

  window.SilentApexArcade = {
    launch,
    getPacMan: () => pacman,
    getPhoenix: () => phoenix,
    leaderboard
  };
})();
