(function () {
  "use strict";

  /* ==========================================================================
     1. SAFE STORAGE & HTML ESCAPING
     ========================================================================== */
  const SafeStore = {
    get(key, fallback) {
      try {
        const val = localStorage.getItem(key);
        return val !== null ? val : fallback;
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

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ==========================================================================
     2. LIGHTWEIGHT WEB AUDIO UI SFX ENGINE
     ========================================================================== */
  class AudioFX {
    constructor() {
      this.ctx = null;
      this.enabled = SafeStore.get("sa_sfx", "1") === "1";
    }

    setEnabled(next) {
      this.enabled = Boolean(next);
      SafeStore.set("sa_sfx", this.enabled ? "1" : "0");
    }

    _ensureCtx() {
      if (!this.enabled) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playClick() {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  /* ==========================================================================
     3. SUBTLE DPR-SCALED AMBIENT EMBER CANVAS (Theme-Aware, Respects Reduced Motion)
     ========================================================================== */
  class EmberCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext("2d") : null;
      this.particles = [];
      this.width = 0;
      this.height = 0;
      this.rafId = 0;
      this.lastTime = 0;
      this.paused = false;
      this.externalPaused = false;

      if (!this.canvas || !this.ctx) return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      this._resize = this._resize.bind(this);
      this._onVisibility = this._onVisibility.bind(this);
      this._tick = this._tick.bind(this);

      this._resize();
      this._seed();
      window.addEventListener("resize", this._resize, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibility);
      this.start();
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
      this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _seed() {
      const count = Math.min(30, Math.max(14, Math.floor(this.width / 46)));
      this.particles = Array.from({ length: count }, () => this._createParticle(true));
    }

    _createParticle(randomY) {
      return {
        x: Math.random() * (this.width || 1200),
        y: randomY ? Math.random() * (this.height || 800) : (this.height || 800) + 10,
        r: 1.1 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 16,
        vy: -(12 + Math.random() * 24),
        alpha: 0.2 + Math.random() * 0.42
      };
    }

    _onVisibility() {
      this.paused = document.hidden;
      if (!this.paused && !this.externalPaused) {
        this.lastTime = performance.now();
        this.start();
      } else if (this.paused) {
        this.stop();
      }
    }

    setExternalPause(paused) {
      this.externalPaused = Boolean(paused);
      if (this.externalPaused) {
        this.stop();
      } else if (!this.paused) {
        this.start();
      }
    }

    start() {
      if (this.rafId || !this.ctx || this.externalPaused) return;
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this._tick);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }

    _tick(now) {
      if (this.externalPaused || this.paused) {
        this.rafId = 0;
        return;
      }
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this._draw(dt);
      this.rafId = requestAnimationFrame(this._tick);
    }

    _draw(dt) {
      const styles = getComputedStyle(document.documentElement);
      const accent = styles.getPropertyValue("--sa-accent").trim() || "#9b5cff";
      const soft = styles.getPropertyValue("--sa-accent-soft").trim() || "#c9a7ff";

      this.ctx.clearRect(0, 0, this.width, this.height);
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y < -12 || p.x < -12 || p.x > this.width + 12) {
          this.particles[i] = this._createParticle(false);
          continue;
        }
        this.ctx.save();
        this.ctx.globalAlpha = p.alpha;
        this.ctx.fillStyle = i % 2 === 0 ? accent : soft;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();
      }
    }
  }

  /* ==========================================================================
     4. INLINE SVG ICON HELPERS
     ========================================================================== */
  const ICONS = {
    instagram:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>',
    youtube:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
    facebook:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z"/></svg>',
    discord:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>',
    kick:
      '<span class="font-display" style="font-size:0.95rem;font-weight:900;">K</span>',
    trophy:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z"/></svg>'
  };

  /* ==========================================================================
     5. MAIN ZERO-BUILD APPLICATION CONTROLLER
     ========================================================================== */
  class SilentApexSite {
    constructor() {
      this.data = null;
      this.state = {
        lang: SafeStore.get("sa_lang", "ar") === "en" ? "en" : "ar",
        theme: SafeStore.get("sa_theme", "dark") === "light" ? "light" : "dark",
        slideIndex: 0,
        mobileMenuOpen: false
      };
      this.toastTimer = null;
      this.arcadeLoadPromise = null;
      this.audioFX = new AudioFX();
      this.emberCanvas = new EmberCanvas(document.getElementById("ember-canvas"));

      this.init();
    }

    t(key) {
      if (!this.data || !this.data.ui) return key;
      const dict = this.data.ui[this.state.lang] || this.data.ui.ar;
      return dict[key] !== undefined ? dict[key] : key;
    }

    localize(value) {
      if (value && typeof value === "object") {
        return value[this.state.lang] ?? value.ar ?? value.en ?? "";
      }
      return value ?? "";
    }

    async init() {
      // Defensive reset: never leave stale scroll-lock classes on load
      document.documentElement.classList.remove("arcade-open");
      document.body.classList.remove("arcade-open");
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";

      this.applyTheme();
      this.applySfxUI();
      this.bindCoreEvents();

      try {
        if (window.location.protocol === "file:" && window.SA_CLUB_DATA_FALLBACK) {
          this.data = JSON.parse(JSON.stringify(window.SA_CLUB_DATA_FALLBACK));
        } else {
          try {
            const response = await fetch(`./data/club-data.json?v=${Date.now()}`, {
              cache: "no-store"
            });
            if (!response.ok) {
              throw new Error(`HTTP ${response.status}`);
            }
            this.data = await response.json();
          } catch (fetchErr) {
            if (window.SA_CLUB_DATA_FALLBACK) {
              this.data = JSON.parse(JSON.stringify(window.SA_CLUB_DATA_FALLBACK));
            } else {
              throw fetchErr;
            }
          }
        }
        this.applyLanguage();
        this.setupScrollSpy();
        this.exposeStageHooks();
      } catch (err) {
        const container = document.getElementById("games-banner-card");
        if (container) {
          container.innerHTML =
            '<div class="load-error-box">تعذّر تحميل ملف البيانات data/club-data.json. يرجى فتح الموقع عبر خادم HTTP محلي أو GitHub Pages.</div>';
        }
        console.error("Failed to load data/club-data.json:", err);
      }
    }

    exposeStageHooks() {
      window.SilentApexContext = {
        getData: () => this.data,
        getLang: () => this.state.lang,
        audioFX: this.audioFX,
        isSfxEnabled: () => this.audioFX.enabled,
        toggleSfx: () => {
          const next = !this.audioFX.enabled;
          this.audioFX.setEnabled(next);
          this.applySfxUI();
          return next;
        },
        setArcadeOpen: (isOpen) => {
          const active = Boolean(isOpen);
          document.documentElement.classList.toggle("arcade-open", active);
          document.body.classList.toggle("arcade-open", active);
          if (!active) {
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
          }
          this.emberCanvas.setExternalPause(active);
        },
        showToast: (msg) => this.showToast(msg)
      };
    }

    loadArcadeModule() {
      if (window.SilentApexArcade) {
        return Promise.resolve(window.SilentApexArcade);
      }
      if (this.arcadeLoadPromise) {
        return this.arcadeLoadPromise;
      }
      this.arcadeLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "./js/arcade.js";
        script.async = true;
        script.onload = () => {
          if (window.SilentApexArcade) {
            resolve(window.SilentApexArcade);
          } else {
            this.arcadeLoadPromise = null;
            reject(new Error("SilentApexArcade global not initialized."));
          }
        };
        script.onerror = () => {
          this.arcadeLoadPromise = null;
          reject(new Error("Failed to load ./js/arcade.js"));
        };
        document.body.appendChild(script);
      });
      return this.arcadeLoadPromise;
    }

    showToast(message) {
      const banner = document.getElementById("toast-banner");
      const textEl = document.getElementById("toast-message");
      if (!banner || !textEl) return;
      textEl.textContent = message;
      banner.hidden = false;
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        banner.hidden = true;
      }, 3400);
    }

    applyTheme() {
      const root = document.documentElement;
      root.setAttribute("data-theme", this.state.theme);
      SafeStore.set("sa_theme", this.state.theme);

      const themeBtn = document.getElementById("theme-toggle");
      if (themeBtn && this.data) {
        themeBtn.setAttribute("aria-label", this.t("themeToggleLabel"));
        themeBtn.setAttribute(
          "title",
          this.state.theme === "dark" ? this.t("themeDarkTitle") : this.t("themeLightTitle")
        );
      }
    }

    applySfxUI() {
      const btn = document.getElementById("sfx-toggle");
      if (!btn) return;
      btn.setAttribute("aria-pressed", String(this.audioFX.enabled));
      if (this.data) {
        const label = this.audioFX.enabled ? this.t("sfxOnLabel") : this.t("sfxOffLabel");
        btn.setAttribute("aria-label", label);
        btn.setAttribute("title", label);
      }
    }

    applyLanguage() {
      if (!this.data) return;
      const isAr = this.state.lang === "ar";
      document.documentElement.lang = isAr ? "ar" : "en";
      document.documentElement.dir = isAr ? "rtl" : "ltr";
      document.title = this.t("pageTitle");
      SafeStore.set("sa_lang", this.state.lang);

      document.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        if (key) {
          el.textContent = this.t(key);
        }
      });

      const langText = document.getElementById("lang-toggle-text");
      const langBtn = document.getElementById("lang-toggle");
      if (langText) langText.textContent = this.t("langToggleText");
      if (langBtn) langBtn.setAttribute("aria-label", this.t("langToggleLabel"));

      const menuBtn = document.getElementById("mobile-menu-toggle");
      if (menuBtn) menuBtn.setAttribute("aria-label", this.t("menuToggleLabel"));

      document.querySelectorAll(".modal-close-btn").forEach((btn) => {
        btn.setAttribute("aria-label", this.t("closeModal"));
      });

      this.applyTheme();
      this.applySfxUI();
      this.syncStaticLinks();
      this.renderShowcase();
      this.renderGamesBanner();
      this.renderOfficials();
      this.renderAchievements();
      this.renderNews();
      this.renderSocialChannels();
    }

    syncStaticLinks() {
      const links = this.data.links || {};

      document.querySelectorAll('[data-link="playerFormUrl"]').forEach((anchor) => {
        if (links.playerFormUrl) {
          anchor.href = links.playerFormUrl;
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
        }
      });

      document.querySelectorAll('[data-link="creatorFormUrl"]').forEach((anchor) => {
        const url = (links.creatorFormUrl || "").trim();
        if (url && /^https?:\/\//i.test(url)) {
          anchor.href = url;
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
        }
      });

      const email = links.email || "silentapexteam@gmail.com";
      const emailLink = document.getElementById("official-email-link");
      const footerEmail = document.getElementById("footer-email-link");
      if (emailLink) {
        emailLink.href = `mailto:${email}`;
        emailLink.textContent = email;
      }
      if (footerEmail) {
        footerEmail.href = `mailto:${email}`;
        footerEmail.textContent = email;
      }
    }

    renderShowcase() {
      const items = this.data.showcase || [];
      if (!items.length) return;
      const total = items.length;
      const idx = ((this.state.slideIndex % total) + total) % total;
      this.state.slideIndex = idx;
      const item = items[idx];

      const counterEl = document.getElementById("carousel-counter");
      if (counterEl) counterEl.textContent = `${idx + 1} / ${total}`;

      const dotsEl = document.getElementById("carousel-dots");
      if (dotsEl) {
        dotsEl.innerHTML = items
          .map(
            (_, i) =>
              `<button type="button" class="carousel-dot ${i === idx ? "is-active" : ""}" data-slide-idx="${i}" aria-label="Slide ${i + 1}"></button>`
          )
          .join("");
      }

      const viewport = document.getElementById("carousel-viewport");
      if (!viewport) return;
      const statsList = (item.stats && item.stats[this.state.lang]) || [];
      const statsHtml = statsList
        .map((s) => `<span class="stat-chip">${escapeHtml(s)}</span>`)
        .join("");

      viewport.innerHTML = `
        <div><span class="sa-badge">${escapeHtml(this.localize(item.badge))}</span></div>
        <h3 class="carousel-title">${escapeHtml(this.localize(item.title))}</h3>
        <p class="carousel-subtitle">${escapeHtml(this.localize(item.subtitle))}</p>
        <p class="card-desc">${escapeHtml(this.localize(item.desc))}</p>
        <div class="carousel-stats">${statsHtml}</div>
      `;
    }

    renderGamesBanner() {
      const banner = this.data.gamesBanner;
      if (banner) {
        const titleEl = document.getElementById("games-banner-title");
        const descEl = document.getElementById("games-banner-desc");
        if (titleEl) titleEl.textContent = this.localize(banner.title);
        if (descEl) descEl.textContent = this.localize(banner.desc);
      }

      const listEl = document.getElementById("optional-games-grid");
      if (!listEl) return;
      const games = Array.isArray(this.data.games) ? this.data.games : [];
      if (!games.length) {
        listEl.hidden = true;
        listEl.innerHTML = "";
        return;
      }

      const isAr = this.state.lang === "ar";
      const openLabel = isAr ? "مفتوح للتقديم" : "Open for Tryouts";
      const fullLabel = isAr ? "مكتمل" : "Roster Full";
      const applyLabel = isAr ? "قدّم الآن ↗" : "Apply Now ↗";
      const playerFormUrl = (this.data.links && this.data.links.playerFormUrl) || "#";

      listEl.hidden = false;
      listEl.innerHTML = games
        .map((game) => {
          const isOpen = game.status === "open";
          const statusClass = isOpen ? "status-badge--open" : "status-badge--full";
          const statusText = isOpen ? openLabel : fullLabel;
          const actionHtml = isOpen
            ? `<a href="${escapeHtml(playerFormUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="width:100%;margin-top:12px;">${escapeHtml(applyLabel)}</a>`
            : "";
          return `
            <article class="sa-card sa-card--interactive optional-game-card">
              <div class="optional-game-head">
                <div>
                  <h3 class="card-title" style="margin:0;">${escapeHtml(this.localize(game.name))}</h3>
                  <p class="card-desc" style="font-size:0.82rem;margin-top:4px;">${escapeHtml(this.localize(game.division))}</p>
                </div>
                <span class="status-badge ${statusClass}">${escapeHtml(statusText)}</span>
              </div>
              <div class="optional-game-tags">
                ${game.platform ? `<span class="stat-chip">${escapeHtml(this.localize(game.platform))}</span>` : ""}
                ${game.genre ? `<span class="stat-chip">${escapeHtml(this.localize(game.genre))}</span>` : ""}
              </div>
              ${actionHtml}
            </article>
          `;
        })
        .join("");
    }

    renderOfficials() {
      const grid = document.getElementById("officials-grid");
      if (!grid) return;

      const lang = this.state.lang;
      const fallbackLogo = (this.data.meta && this.data.meta.logo) || "assets/logo.webp";

      grid.innerHTML = (this.data.officials || [])
        .map((off) => {
          const primaryName = lang === "ar" ? off.nameAr : off.nameEn;
          const secondaryName = lang === "ar" ? off.nameEn : off.nameAr;
          const avatarHtml = off.photo
            ? `<img src="./${escapeHtml(off.photo)}" alt="${escapeHtml(primaryName)}" class="avatar-photo" loading="lazy" width="72" height="72" />`
            : `<img src="./${escapeHtml(fallbackLogo)}" alt="${escapeHtml(primaryName)}" class="avatar-logo" loading="lazy" width="46" height="46" />`;

          const secondRow = off.instagramUrl
            ? `<div class="meta-row">
                 <span class="meta-label">${escapeHtml(this.t("igLabel"))}</span>
                 <a href="${escapeHtml(off.instagramUrl)}" target="_blank" rel="noopener noreferrer" class="meta-link" dir="ltr">${escapeHtml(off.instagramHandle)} ↗</a>
               </div>`
            : `<div class="meta-row">
                 <span class="meta-label">${escapeHtml(this.t("scopeLabel"))}</span>
                 <span class="meta-value">${escapeHtml(this.localize(off.focusArea))}</span>
               </div>`;

          const igButton = off.instagramUrl
            ? `<a href="${escapeHtml(off.instagramUrl)}" target="_blank" rel="noopener noreferrer" class="ig-cta-link">
                 <span class="ig-cta-left">${ICONS.instagram}<span>${escapeHtml(this.localize(off.instagramLabel))}</span></span>
                 <span class="ig-cta-handle" dir="ltr">${escapeHtml(off.instagramHandle)} ↗</span>
               </a>`
            : "";

          return `
            <article class="sa-card sa-card--interactive official-card">
              <div>
                <span class="sa-badge">${escapeHtml(this.localize(off.roleBadge))}</span>
                <div class="official-head">
                  <div class="official-avatar">${avatarHtml}</div>
                  <div>
                    <h3 class="official-name">${escapeHtml(primaryName)}</h3>
                    <p class="official-subname" dir="ltr">${escapeHtml(secondaryName)}</p>
                  </div>
                </div>
                <p class="card-desc">${escapeHtml(this.localize(off.desc))}</p>
                <div class="sa-subbox official-meta">
                  <div class="meta-row">
                    <span class="meta-label">${escapeHtml(this.t("roleLabel"))}</span>
                    <span class="meta-value">${escapeHtml(this.localize(off.roleTitle))}</span>
                  </div>
                  ${secondRow}
                </div>
                ${igButton}
              </div>
              <div>
                <button type="button" class="btn btn-primary btn-pill btn-sm" data-official-id="${escapeHtml(off.id)}">
                  ${escapeHtml(this.t("officialCardBtn"))}
                </button>
              </div>
            </article>
          `;
        })
        .join("");
    }

    renderAchievements() {
      const grid = document.getElementById("achievements-grid");
      if (!grid) return;

      grid.innerHTML = (this.data.achievements || [])
        .map(
          (ach) => `
          <article class="sa-card sa-card--interactive achievement-card">
            <div class="achievement-top">
              <span class="trophy-pill">${ICONS.trophy}<span>${escapeHtml(this.localize(ach.placement))}</span></span>
              <span class="sa-badge">${escapeHtml(this.localize(ach.season))}</span>
            </div>
            <h3 class="achievement-game" dir="ltr">${escapeHtml(ach.game)}</h3>
            <p class="achievement-tournament">${escapeHtml(this.localize(ach.tournament))}</p>
            <p class="card-desc">${escapeHtml(this.localize(ach.summary))}</p>
          </article>
        `
        )
        .join("");
    }

    renderNews() {
      const grid = document.getElementById("news-articles-grid");
      if (!grid) return;

      grid.innerHTML = (this.data.news || [])
        .map(
          (art) => `
          <article class="sa-card sa-card--interactive news-card">
            <div>
              <div class="news-meta">
                <span class="sa-badge">${escapeHtml(this.localize(art.tag))}</span>
                <span class="news-date">${escapeHtml(this.localize(art.date))}</span>
              </div>
              <h3 class="card-title">${escapeHtml(this.localize(art.title))}</h3>
              <p class="card-desc">${escapeHtml(this.localize(art.summary))}</p>
            </div>
            <div>
              <button type="button" class="btn btn-secondary btn-pill btn-sm" data-news-id="${escapeHtml(art.id)}">
                ${escapeHtml(this.t("readMoreBtn"))}
              </button>
            </div>
          </article>
        `
        )
        .join("");
    }

    renderSocialChannels() {
      const grid = document.getElementById("social-links-grid");
      if (!grid) return;

      grid.innerHTML = (this.data.socialChannels || [])
        .map((ch) => {
          const iconHtml = ICONS[ch.icon] || "";
          const handleText = this.localize(ch.handle);
          const isHandleLtr = typeof ch.handle === "string";
          const actionText = ch.wide ? this.t("joinNow") : this.t("visitLink");
          return `
            <a href="${escapeHtml(ch.url)}" target="_blank" rel="noopener noreferrer" class="social-card ${ch.wide ? "social-card--wide" : ""}">
              <div class="social-card-left">
                <span class="social-icon-box">${iconHtml}</span>
                <div style="min-width:0;">
                  <h3 class="social-title">${escapeHtml(this.localize(ch.name))}</h3>
                  <p class="social-handle" ${isHandleLtr ? 'dir="ltr"' : ""}>${escapeHtml(handleText)}</p>
                </div>
              </div>
              <span class="social-action">${escapeHtml(actionText)}</span>
            </a>
          `;
        })
        .join("");
    }

    openOfficialModal(officialId) {
      const off = (this.data.officials || []).find((o) => o.id === officialId);
      if (!off) return;

      const modal = document.getElementById("official-modal");
      const body = document.getElementById("official-modal-body");
      if (!modal || !body) return;

      const lang = this.state.lang;
      const primaryName = lang === "ar" ? off.nameAr : off.nameEn;
      const secondaryName = lang === "ar" ? off.nameEn : off.nameAr;
      const fallbackLogo = (this.data.meta && this.data.meta.logo) || "assets/logo.webp";

      const avatarHtml = off.photo
        ? `<img src="./${escapeHtml(off.photo)}" alt="${escapeHtml(primaryName)}" class="avatar-photo" />`
        : `<img src="./${escapeHtml(fallbackLogo)}" alt="${escapeHtml(primaryName)}" class="avatar-logo" />`;

      const igAction = off.instagramUrl
        ? `<a href="${escapeHtml(off.instagramUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-pill btn-sm">
             ${ICONS.instagram}
             <span dir="ltr">${escapeHtml(off.instagramHandle)} ↗</span>
           </a>`
        : "";

      body.innerHTML = `
        <div class="modal-header-row">
          <div class="official-avatar official-avatar--lg">${avatarHtml}</div>
          <div>
            <span class="sa-kicker" style="margin-bottom:2px;">${escapeHtml(this.localize(off.roleBadge))}</span>
            <h3 id="official-modal-title" class="official-name" style="font-size:1.35rem;">${escapeHtml(primaryName)}</h3>
            <p class="official-subname" dir="ltr">${escapeHtml(secondaryName)}</p>
          </div>
        </div>
        <p class="card-desc" style="margin-bottom:16px;">${escapeHtml(this.localize(off.desc))}</p>
        <div class="sa-subbox official-meta" style="margin-block:0;">
          <div class="meta-row">
            <span class="meta-label">${escapeHtml(this.t("roleLabel"))}</span>
            <span class="meta-value">${escapeHtml(this.localize(off.roleTitle))}</span>
          </div>
          <div class="meta-row">
            <span class="meta-label">${escapeHtml(this.t("deptLabel"))}</span>
            <span class="meta-value" style="color:var(--sa-accent-text);">${escapeHtml(this.localize(off.department))}</span>
          </div>
          <div>
            <span class="meta-label" style="display:block;margin-bottom:4px;">${escapeHtml(this.t("respLabel"))}</span>
            <span class="meta-value" style="display:block;text-align:start;">${escapeHtml(this.localize(off.responsibilities))}</span>
          </div>
        </div>
        <div class="modal-actions">
          ${igAction}
          <button type="button" id="modal-goto-contact" class="btn btn-secondary btn-pill btn-sm">
            ${escapeHtml(this.t("contactMgmtBtn"))}
          </button>
        </div>
      `;

      modal.hidden = false;
      this.audioFX.playClick();
    }

    openNewsModal(newsId) {
      const art = (this.data.news || []).find((a) => a.id === newsId);
      if (!art) return;

      const modal = document.getElementById("news-reader-modal");
      const body = document.getElementById("news-modal-body");
      if (!modal || !body) return;

      body.innerHTML = `
        <div style="padding-inline-end:48px;">
          <span class="sa-badge" style="margin-bottom:12px;">${escapeHtml(this.localize(art.tag))} • ${escapeHtml(this.localize(art.date))}</span>
          <h3 id="news-modal-title" class="section-title" style="font-size:1.35rem;margin-bottom:12px;">${escapeHtml(this.localize(art.title))}</h3>
        </div>
        <p class="card-desc" style="font-size:0.96rem;">${escapeHtml(this.localize(art.fullText))}</p>
      `;

      modal.hidden = false;
      this.audioFX.playClick();
    }

    closeAllModals() {
      const offModal = document.getElementById("official-modal");
      const newsModal = document.getElementById("news-reader-modal");
      if (offModal) offModal.hidden = true;
      if (newsModal) newsModal.hidden = true;
    }

    isAnyModalOpen() {
      const offModal = document.getElementById("official-modal");
      const newsModal = document.getElementById("news-reader-modal");
      return Boolean((offModal && !offModal.hidden) || (newsModal && !newsModal.hidden));
    }

    setMobileMenu(open) {
      this.state.mobileMenuOpen = Boolean(open);
      const drawer = document.getElementById("mobile-nav-drawer");
      const btn = document.getElementById("mobile-menu-toggle");
      if (drawer) drawer.hidden = !this.state.mobileMenuOpen;
      if (btn) btn.setAttribute("aria-expanded", String(this.state.mobileMenuOpen));
    }

    copyEmail() {
      const email =
        (this.data && this.data.links && this.data.links.email) ||
        "silentapexteam@gmail.com";

      const fallbackCopy = () => {
        const ta = document.createElement("textarea");
        ta.value = email;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand("copy");
        } catch (_) {}
        document.body.removeChild(ta);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }

      this.audioFX.playClick();
      this.showToast(this.t("toastEmailCopied"));
    }

    bindCoreEvents() {
      // Theme Toggle (44x44 real button)
      const themeBtn = document.getElementById("theme-toggle");
      if (themeBtn) {
        themeBtn.addEventListener("click", () => {
          this.state.theme = this.state.theme === "dark" ? "light" : "dark";
          this.audioFX.playClick();
          this.applyTheme();
        });
      }

      // Language Toggle (AR / EN)
      const langBtn = document.getElementById("lang-toggle");
      if (langBtn) {
        langBtn.addEventListener("click", () => {
          this.state.lang = this.state.lang === "ar" ? "en" : "ar";
          this.audioFX.playClick();
          this.applyLanguage();
        });
      }

      // SFX Toggle
      const sfxBtn = document.getElementById("sfx-toggle");
      if (sfxBtn) {
        sfxBtn.addEventListener("click", () => {
          const next = !this.audioFX.enabled;
          this.audioFX.setEnabled(next);
          this.applySfxUI();
          if (next) this.audioFX.playClick();
        });
      }

      // Mobile Navigation Drawer Toggle
      const menuBtn = document.getElementById("mobile-menu-toggle");
      if (menuBtn) {
        menuBtn.addEventListener("click", () => {
          this.audioFX.playClick();
          this.setMobileMenu(!this.state.mobileMenuOpen);
        });
      }

      // Close mobile menu when a nav link is selected
      document.querySelectorAll(".nav-link").forEach((link) => {
        link.addEventListener("click", () => {
          this.audioFX.playClick();
          this.setMobileMenu(false);
        });
      });

      // Play subtle click SFX on recruitment buttons
      document
        .querySelectorAll('[data-link="playerFormUrl"], [data-link="creatorFormUrl"]')
        .forEach((btn) => {
          btn.addEventListener("click", () => {
            this.audioFX.playClick();
          });
        });

      // Carousel Controls & Dots
      const prevBtn = document.getElementById("prev-slide-btn");
      const nextBtn = document.getElementById("next-slide-btn");
      if (prevBtn) {
        prevBtn.addEventListener("click", () => {
          this.state.slideIndex -= 1;
          this.audioFX.playClick();
          this.renderShowcase();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          this.state.slideIndex += 1;
          this.audioFX.playClick();
          this.renderShowcase();
        });
      }
      const dotsWrap = document.getElementById("carousel-dots");
      if (dotsWrap) {
        dotsWrap.addEventListener("click", (e) => {
          const dot = e.target.closest("[data-slide-idx]");
          if (!dot) return;
          this.state.slideIndex = Number(dot.getAttribute("data-slide-idx")) || 0;
          this.audioFX.playClick();
          this.renderShowcase();
        });
      }

      // Officials & News Delegated Modal Triggers
      const officialsGrid = document.getElementById("officials-grid");
      if (officialsGrid) {
        officialsGrid.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-official-id]");
          if (btn) this.openOfficialModal(btn.getAttribute("data-official-id"));
        });
      }

      const newsGrid = document.getElementById("news-articles-grid");
      if (newsGrid) {
        newsGrid.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-news-id]");
          if (btn) this.openNewsModal(btn.getAttribute("data-news-id"));
        });
      }

      // Modal Close Handlers
      const officialModal = document.getElementById("official-modal");
      if (officialModal) {
        officialModal.addEventListener("click", (e) => {
          if (e.target === officialModal || e.target.closest("#close-official-modal")) {
            this.closeAllModals();
          } else if (e.target.closest("#modal-goto-contact")) {
            this.closeAllModals();
            const contactEl = document.getElementById("contact-hq-section");
            if (contactEl) contactEl.scrollIntoView({ behavior: "smooth" });
          }
        });
      }

      const newsModal = document.getElementById("news-reader-modal");
      if (newsModal) {
        newsModal.addEventListener("click", (e) => {
          if (e.target === newsModal || e.target.closest("#close-news-modal")) {
            this.closeAllModals();
          }
        });
      }

      // Stage 3 Lazy-Loaded Arcade Triggers (loads js/arcade.js ONLY on first user click)
      const arcadeSection = document.getElementById("arcade-hub-section");
      if (arcadeSection) {
        arcadeSection.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-arcade-action]");
          if (!btn) return;
          this.audioFX.playClick();
          const action = btn.getAttribute("data-arcade-action");
          if (!action) return;

          btn.setAttribute("aria-busy", "true");
          this.loadArcadeModule()
            .then((arcade) => {
              arcade.launch(action);
            })
            .catch((err) => {
              console.error("Arcade lazy load failed:", err);
              this.showToast(
                this.state.lang === "ar"
                  ? "تعذّر تحميل صالة الأركيد. يرجى المحاولة مرة أخرى."
                  : "Could not load Arcade Hall. Please try again."
              );
            })
            .finally(() => {
              btn.removeAttribute("aria-busy");
            });
        });
      }

      // Copy Email & Back to Top
      const copyBtn = document.getElementById("copy-email-btn");
      if (copyBtn) copyBtn.addEventListener("click", () => this.copyEmail());

      const backTopBtn = document.getElementById("back-to-top-btn");
      if (backTopBtn) {
        backTopBtn.addEventListener("click", () => {
          this.audioFX.playClick();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }

      // Keyboard Shortcuts
      document.addEventListener("keydown", (e) => {
        if (document.body.classList.contains("arcade-open")) {
          return;
        }
        if (e.key === "Escape") {
          this.closeAllModals();
          this.setMobileMenu(false);
          return;
        }
        if (this.isAnyModalOpen()) return;
        const tag = e.target && e.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (e.key === "ArrowRight") {
          this.state.slideIndex += 1;
          this.renderShowcase();
        } else if (e.key === "ArrowLeft") {
          this.state.slideIndex -= 1;
          this.renderShowcase();
        }
      });

      // Scroll Progress Bar
      window.addEventListener(
        "scroll",
        () => {
          const scrollTop = window.scrollY || document.documentElement.scrollTop;
          const docHeight = document.documentElement.scrollHeight - window.innerHeight;
          const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
          const bar = document.getElementById("scroll-progress");
          if (bar) bar.style.width = `${pct}%`;
        },
        { passive: true }
      );

      // Ensure scroll lock is cleared on browser bfcache restore
      window.addEventListener("pageshow", () => {
        const hasOpenArcade = Boolean(
          document.querySelector(".sa-arcade-overlay:not([hidden]), .sa-lb-modal:not([hidden])")
        );
        if (!hasOpenArcade) {
          document.documentElement.classList.remove("arcade-open");
          document.body.classList.remove("arcade-open");
          document.documentElement.style.overflow = "";
          document.body.style.overflow = "";
        }
      });
    }

    setupScrollSpy() {
      if (!("IntersectionObserver" in window)) return;
      const sectionIds = [
        "hero-banner",
        "games-roster-section",
        "about-hub-section",
        "teams-roster-section",
        "trophies-arena-section",
        "arcade-hub-section",
        "news-media-section",
        "contact-hq-section"
      ];

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const activeId = entry.target.id;
              document.querySelectorAll(".nav-link[data-nav]").forEach((link) => {
                link.classList.toggle("is-active", link.getAttribute("data-nav") === activeId);
              });
            }
          });
        },
        { rootMargin: "-25% 0px -60% 0px", threshold: 0.05 }
      );

      sectionIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      });
    }
  }

  new SilentApexSite();
})();
