(function () {
  "use strict";

  const DATA_FILE_PATH = "data/club-data.json";
  const STORE_KEYS = {
    owner: "sa_admin_owner",
    repo: "sa_admin_repo",
    branch: "sa_admin_branch",
    token: "sa_admin_token",
    theme: "sa_theme"
  };

  /* ==========================================================================
     1. SAFE STORAGE, ESCAPING & 100% UTF-8 BASE64 CODEC (ARABIC & EMOJI SAFE)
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
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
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

  /**
   * Encodes any Unicode string (Arabic, diacritics, emojis) to Base64 via TextEncoder.
   */
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(String(str));
    const chunkSize = 0x8000;
    let binary = "";
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
  }

  /**
   * Decodes Base64 (including GitHub API line-wrapped Base64) back to UTF-8 string.
   */
  function base64ToUtf8(base64) {
    const clean = String(base64 || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  }

  // Expose codec cleanly for verification and future modules
  window.SilentApexCodec = { utf8ToBase64, base64ToUtf8 };

  /* ==========================================================================
     2. GITHUB CONTENTS API CLIENT (ZERO BACKEND)
     ========================================================================== */
  function buildGitHubFileUrl(owner, repo, branch, withRef) {
    const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${DATA_FILE_PATH}`;
    return withRef ? `${base}?ref=${encodeURIComponent(branch)}` : base;
  }

  function buildGitHubHeaders(token, withJsonBody) {
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (withJsonBody) {
      headers["Content-Type"] = "application/json";
    }
    return headers;
  }

  async function parseGitHubError(response) {
    let apiMsg = "";
    try {
      const errJson = await response.json();
      if (errJson && errJson.message) apiMsg = errJson.message;
    } catch (_) {}

    if (response.status === 401) {
      return "رمز الوصول (Token) غير صالح أو منتهي الصلاحية. تحقق من التوكن ثم أعد المحاولة.";
    }
    if (response.status === 403) {
      return "لا يملك التوكن صلاحية القراءة/الكتابة على محتوى المستودع (Contents: Read and write).";
    }
    if (response.status === 404) {
      return "لم يتم العثور على المستودع أو الفرع أو الملف data/club-data.json. تحقق من owner و repo و branch.";
    }
    if (response.status === 409) {
      return "حدث تعارض في إصدار الملف (SHA Conflict). أعد المحاولة الآن لجلب أحدث نسخة.";
    }
    return apiMsg
      ? `خطأ من GitHub API (${response.status}): ${apiMsg}`
      : `فشل الاتصال بـ GitHub API (رمز الحالة ${response.status}).`;
  }

  async function githubGetClubData({ owner, repo, branch, token }) {
    const url = buildGitHubFileUrl(owner, repo, branch, true);
    const response = await fetch(url, {
      method: "GET",
      headers: buildGitHubHeaders(token, false),
      cache: "no-store"
    });
    if (!response.ok) {
      const err = new Error(await parseGitHubError(response));
      err.status = response.status;
      throw err;
    }
    const payload = await response.json();
    const decodedText = base64ToUtf8(payload.content || "");
    const parsedData = JSON.parse(decodedText);
    return {
      sha: payload.sha || "",
      data: parsedData
    };
  }

  async function githubGetLatestSha({ owner, repo, branch, token }) {
    const url = buildGitHubFileUrl(owner, repo, branch, true);
    const response = await fetch(url, {
      method: "GET",
      headers: buildGitHubHeaders(token, false),
      cache: "no-store"
    });
    if (response.status === 404) {
      return "";
    }
    if (!response.ok) {
      const err = new Error(await parseGitHubError(response));
      err.status = response.status;
      throw err;
    }
    const payload = await response.json();
    return payload.sha || "";
  }

  async function githubPublishClubData({ owner, repo, branch, token }, dataObj) {
    // 1. Fetch latest SHA right before PUT to prevent 409 conflicts
    const latestSha = await githubGetLatestSha({ owner, repo, branch, token });

    // 2. Format JSON and encode safely to UTF-8 Base64
    const formattedJson = JSON.stringify(dataObj, null, 2) + "\n";
    const encodedContent = utf8ToBase64(formattedJson);

    // 3. Build clean timestamped commit message
    const isoStamp = new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";
    const body = {
      message: `chore(content): update club-data.json via SilentApex Admin (${isoStamp})`,
      content: encodedContent,
      branch
    };
    if (latestSha) {
      body.sha = latestSha;
    }

    // 4. PUT /repos/{owner}/{repo}/contents/data/club-data.json
    const url = buildGitHubFileUrl(owner, repo, branch, false);
    const response = await fetch(url, {
      method: "PUT",
      headers: buildGitHubHeaders(token, true),
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const err = new Error(await parseGitHubError(response));
      err.status = response.status;
      throw err;
    }

    const result = await response.json();
    return {
      sha: (result.content && result.content.sha) || "",
      commitUrl: (result.commit && result.commit.html_url) || ""
    };
  }

  /* ==========================================================================
     3. ADMIN PANEL CONTROLLER
     ========================================================================== */
  class SilentApexAdmin {
    constructor() {
      this.config = {
        owner: SafeStore.get(STORE_KEYS.owner, ""),
        repo: SafeStore.get(STORE_KEYS.repo, ""),
        branch: SafeStore.get(STORE_KEYS.branch, "main") || "main",
        token: SafeStore.get(STORE_KEYS.token, "")
      };
      this.theme = SafeStore.get(STORE_KEYS.theme, "dark") === "light" ? "light" : "dark";
      this.mode = "disconnected"; // "github" | "local" | "disconnected"
      this.currentSha = "";
      this.data = null;
      this.activeTab = "hero";
      this.isDirty = false;
      this.toastTimer = null;

      this.init();
    }

    init() {
      this.applyTheme();
      this.hydrateConnectForm();
      this.bindStaticEvents();
    }

    applyTheme() {
      document.documentElement.setAttribute("data-theme", this.theme);
      SafeStore.set(STORE_KEYS.theme, this.theme);
    }

    hydrateConnectForm() {
      const ownerEl = document.getElementById("gh-owner");
      const repoEl = document.getElementById("gh-repo");
      const branchEl = document.getElementById("gh-branch");
      const tokenEl = document.getElementById("gh-token");
      if (ownerEl) ownerEl.value = this.config.owner;
      if (repoEl) repoEl.value = this.config.repo;
      if (branchEl) branchEl.value = this.config.branch || "main";
      if (tokenEl) tokenEl.value = this.config.token;
    }

    showToast(message) {
      const toast = document.getElementById("admin-toast");
      const text = document.getElementById("admin-toast-text");
      if (!toast || !text) return;
      text.textContent = message;
      toast.hidden = false;
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        toast.hidden = true;
      }, 3600);
    }

    showConnectError(msg) {
      const box = document.getElementById("connect-error-box");
      if (!box) return;
      if (!msg) {
        box.hidden = true;
        box.textContent = "";
      } else {
        box.textContent = msg;
        box.hidden = false;
      }
    }

    showPublishBanner(html, isError) {
      const banner = document.getElementById("publish-banner");
      if (!banner) return;
      if (!html) {
        banner.hidden = true;
        banner.innerHTML = "";
        return;
      }
      banner.classList.toggle("publish-banner--error", Boolean(isError));
      banner.innerHTML = html;
      banner.hidden = false;
    }

    markDirty(dirty) {
      this.isDirty = Boolean(dirty);
      const pill = document.getElementById("dirty-indicator-pill");
      if (pill) pill.hidden = !this.isDirty;
    }

    ensureDataSchema(raw) {
      const data = raw && typeof raw === "object" ? raw : {};
      data.meta = data.meta || {
        brandName: "SilentApex",
        logo: "assets/logo.webp",
        email: "silentapexteam@gmail.com"
      };
      data.links = data.links || {
        playerFormUrl: "https://forms.gle/FY7pJq7g44p5SZ938",
        creatorFormUrl: "https://forms.gle/UqzBAFjZDWND87k86",
        discord: "https://discord.gg/7r7b6ba5R",
        youtube: "https://youtube.com/@silentapexteam-k4q?si=tYlRPlw-r03Zpe0J",
        facebook: "https://www.facebook.com/share/1WA6wYTtoq/",
        instagram: "https://www.instagram.com/silentapexteam?cplk=MW5kanV2enU3NmI4Ng==",
        kick: "https://kick.com/silent-apex-team",
        email: "silentapexteam@gmail.com"
      };
      data.gamesBanner = data.gamesBanner || {
        title: {
          ar: "متواجد جميع ألعاب الـ Esports",
          en: "All Esports Titles Available"
        },
        desc: {
          ar: "يضم نادي SilentApex كافة الألعاب التنافسية بمختلف المنصات (PC، موبايل، وكونسول) للذكور والإناث، مع فرق جاهزة للمنافسة في البطولات المحلية والعالمية.",
          en: "SilentApex covers all competitive esports titles across PC, Mobile, and Console for both male and female players competing in local and international tournaments."
        }
      };
      if (!Array.isArray(data.games)) {
        data.games = [];
      }
      data.ui = data.ui || { ar: {}, en: {} };
      data.ui.ar = data.ui.ar || {};
      data.ui.en = data.ui.en || {};
      if (!Array.isArray(data.showcase)) data.showcase = [];
      if (!Array.isArray(data.officials)) data.officials = [];
      if (!Array.isArray(data.achievements)) data.achievements = [];
      if (!Array.isArray(data.news)) data.news = [];
      if (!Array.isArray(data.socialChannels)) data.socialChannels = [];
      return data;
    }

    openEditor(mode) {
      this.mode = mode;
      this.showConnectError("");
      this.showPublishBanner("", false);

      const connectScreen = document.getElementById("connect-screen");
      const editorShell = document.getElementById("editor-shell");
      const headerLogout = document.getElementById("header-logout-btn");
      if (connectScreen) connectScreen.hidden = true;
      if (editorShell) editorShell.hidden = false;
      if (headerLogout) headerLogout.hidden = false;

      const statusPill = document.getElementById("connection-status-pill");
      const repoLabel = document.getElementById("connection-repo-label");
      const publishBtn = document.getElementById("publish-btn");

      if (mode === "github") {
        if (statusPill) {
          statusPill.textContent = "متصل بـ GitHub API";
          statusPill.className = "status-pill status-pill--live";
        }
        if (repoLabel) {
          repoLabel.textContent = `${this.config.owner}/${this.config.repo} • branch: ${this.config.branch} • ${DATA_FILE_PATH}`;
        }
        if (publishBtn) {
          publishBtn.disabled = false;
          publishBtn.textContent = "حفظ ونشر على الموقع";
        }
      } else {
        if (statusPill) {
          statusPill.textContent = "وضع المعاينة المحلية (بدون توكن)";
          statusPill.className = "status-pill status-pill--local";
        }
        if (repoLabel) {
          repoLabel.textContent = `local: ./${DATA_FILE_PATH} — للتنفيذ المباشر على GitHub اضغط «إعدادات GitHub»`;
        }
        if (publishBtn) {
          publishBtn.disabled = false;
          publishBtn.textContent = "حفظ ونشر على الموقع";
        }
      }

      this.markDirty(false);
      this.renderAllPanels();
      this.switchTab(this.activeTab);
    }

    showConnectScreen() {
      const connectScreen = document.getElementById("connect-screen");
      const editorShell = document.getElementById("editor-shell");
      if (connectScreen) connectScreen.hidden = false;
      if (editorShell) editorShell.hidden = true;
      this.hydrateConnectForm();
    }

    logoutAndClearToken() {
      SafeStore.remove(STORE_KEYS.owner);
      SafeStore.remove(STORE_KEYS.repo);
      SafeStore.remove(STORE_KEYS.branch);
      SafeStore.remove(STORE_KEYS.token);

      this.config = { owner: "", repo: "", branch: "main", token: "" };
      this.currentSha = "";
      this.mode = "disconnected";
      this.data = null;
      this.markDirty(false);
      this.showPublishBanner("", false);
      this.showConnectError("");

      const headerLogout = document.getElementById("header-logout-btn");
      if (headerLogout) headerLogout.hidden = true;

      this.showConnectScreen();
      this.showToast("تم تسجيل الخروج ومسح التوكن وإعدادات GitHub من المتصفح نهائياً.");
    }

    switchTab(tabName) {
      this.activeTab = tabName;
      document.querySelectorAll(".tab-btn[data-tab]").forEach((btn) => {
        const isActive = btn.getAttribute("data-tab") === tabName;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-selected", String(isActive));
      });
      document.querySelectorAll(".tab-panel[data-panel]").forEach((panel) => {
        panel.hidden = panel.getAttribute("data-panel") !== tabName;
      });
    }

    /* ------------------------------------------------------------------------
       RENDER ALL 5 VISUAL EDITOR TABS
       ------------------------------------------------------------------------ */
    renderAllPanels() {
      this.renderHeroPanel();
      this.renderGamesPanel();
      this.renderOfficialsPanel();
      this.renderContentPanel();
      this.renderContactPanel();
    }

    renderHeroPanel() {
      const panel = document.getElementById("panel-hero");
      if (!panel || !this.data) return;
      const ar = this.data.ui.ar;
      const en = this.data.ui.en;
      const links = this.data.links;

      panel.innerHTML = `
        <div>
          <span class="admin-kicker">HERO &amp; APPLICATION FORMS</span>
          <h2 class="admin-title">الرئيسية وروابط الاستمارات</h2>
          <p class="admin-subtitle">تعديل العناوين الرئيسية، النبذة التعريفية، وروابط استمارات اللاعبين وصنّاع المحتوى.</p>
        </div>

        <div class="admin-subcard">
          <h3 class="item-card-title">روابط استمارات الانضمام الرسمية</h3>
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="inp-player-form">رابط استمارة «انضم كلاعب»</label>
              <input id="inp-player-form" type="url" dir="ltr" class="field-input" data-bind="links.playerFormUrl" value="${escapeHtml(links.playerFormUrl || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-creator-form">رابط استمارة «انضم كصانع محتوى»</label>
              <input id="inp-creator-form" type="url" dir="ltr" class="field-input" data-bind="links.creatorFormUrl" value="${escapeHtml(links.creatorFormUrl || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-player-btn-ar">نص زر اللاعب (عربي)</label>
              <input id="inp-player-btn-ar" type="text" class="field-input" data-bind="ui.ar.joinPlayerBtn" value="${escapeHtml(ar.joinPlayerBtn || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-player-btn-en">Player Button Text (EN)</label>
              <input id="inp-player-btn-en" type="text" dir="ltr" class="field-input" data-bind="ui.en.joinPlayerBtn" value="${escapeHtml(en.joinPlayerBtn || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-creator-btn-ar">نص زر صانع المحتوى (عربي)</label>
              <input id="inp-creator-btn-ar" type="text" class="field-input" data-bind="ui.ar.joinCreatorBtn" value="${escapeHtml(ar.joinCreatorBtn || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-creator-btn-en">Creator Button Text (EN)</label>
              <input id="inp-creator-btn-en" type="text" dir="ltr" class="field-input" data-bind="ui.en.joinCreatorBtn" value="${escapeHtml(en.joinCreatorBtn || "")}" />
            </div>
          </div>
        </div>

        <div class="admin-subcard">
          <h3 class="item-card-title">نصوص الواجهة الرئيسية (Hero Section)</h3>
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="inp-hero-headline-ar">العنوان الرئيسي (عربي)</label>
              <input id="inp-hero-headline-ar" type="text" class="field-input" data-bind="ui.ar.heroHeadline" value="${escapeHtml(ar.heroHeadline || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-hero-headline-en">Hero Headline (EN)</label>
              <input id="inp-hero-headline-en" type="text" dir="ltr" class="field-input" data-bind="ui.en.heroHeadline" value="${escapeHtml(en.heroHeadline || "")}" />
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-hero-desc-ar">النبذة الرئيسية (عربي)</label>
              <textarea id="inp-hero-desc-ar" class="field-textarea" data-bind="ui.ar.heroDesc">${escapeHtml(ar.heroDesc || "")}</textarea>
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-hero-desc-en">Hero Description (EN)</label>
              <textarea id="inp-hero-desc-en" dir="ltr" class="field-textarea" data-bind="ui.en.heroDesc">${escapeHtml(en.heroDesc || "")}</textarea>
            </div>
          </div>
        </div>

        <div class="admin-subcard">
          <h3 class="item-card-title">قسم «من نحن» (About SilentApex)</h3>
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="inp-about-head-ar">عنوان القسم (عربي)</label>
              <input id="inp-about-head-ar" type="text" class="field-input" data-bind="ui.ar.aboutHeading" value="${escapeHtml(ar.aboutHeading || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-about-head-en">About Heading (EN)</label>
              <input id="inp-about-head-en" type="text" dir="ltr" class="field-input" data-bind="ui.en.aboutHeading" value="${escapeHtml(en.aboutHeading || "")}" />
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-about-p1-ar">الفقرة الأولى (عربي)</label>
              <textarea id="inp-about-p1-ar" class="field-textarea" data-bind="ui.ar.aboutP1">${escapeHtml(ar.aboutP1 || "")}</textarea>
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-about-p1-en">Paragraph 1 (EN)</label>
              <textarea id="inp-about-p1-en" dir="ltr" class="field-textarea" data-bind="ui.en.aboutP1">${escapeHtml(en.aboutP1 || "")}</textarea>
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-about-p2-ar">الفقرة الثانية (عربي)</label>
              <textarea id="inp-about-p2-ar" class="field-textarea" data-bind="ui.ar.aboutP2">${escapeHtml(ar.aboutP2 || "")}</textarea>
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-about-p2-en">Paragraph 2 (EN)</label>
              <textarea id="inp-about-p2-en" dir="ltr" class="field-textarea" data-bind="ui.en.aboutP2">${escapeHtml(en.aboutP2 || "")}</textarea>
            </div>
          </div>
        </div>
      `;
    }

    renderGamesPanel() {
      const panel = document.getElementById("panel-games");
      if (!panel || !this.data) return;
      const banner = this.data.gamesBanner;
      const games = this.data.games || [];

      const gamesListHtml = games.length
        ? games
            .map((game, idx) => {
              const isOpen = game.status === "open";
              const toggleBtnClass = isOpen ? "btn-open-status" : "btn-full-status";
              const toggleLabel = isOpen
                ? "الحالة: مفتوح للتقديم (اضغط للتبديل)"
                : "الحالة: مكتمل (اضغط للتبديل)";
              return `
                <div class="admin-subcard">
                  <div class="item-card-header">
                    <h4 class="item-card-title">${escapeHtml((game.name && game.name.ar) || `لعبة #${idx + 1}`)}</h4>
                    <div class="item-card-controls">
                      <button type="button" class="btn btn-sm ${toggleBtnClass}" data-action="toggle-game-status" data-index="${idx}">
                        ${toggleLabel}
                      </button>
                      <button type="button" class="btn btn-warn btn-sm" data-action="delete-game" data-index="${idx}">
                        حذف
                      </button>
                    </div>
                  </div>
                  <div class="form-grid">
                    <div class="field">
                      <label class="field-label">اسم اللعبة (عربي)</label>
                      <input type="text" class="field-input" data-bind="games.${idx}.name.ar" value="${escapeHtml(game.name && game.name.ar)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">Game Name (EN)</label>
                      <input type="text" dir="ltr" class="field-input" data-bind="games.${idx}.name.en" value="${escapeHtml(game.name && game.name.en)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">القسم / الوصف (عربي)</label>
                      <input type="text" class="field-input" data-bind="games.${idx}.division.ar" value="${escapeHtml(game.division && game.division.ar)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">Division (EN)</label>
                      <input type="text" dir="ltr" class="field-input" data-bind="games.${idx}.division.en" value="${escapeHtml(game.division && game.division.en)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">المنصة (عربي)</label>
                      <input type="text" class="field-input" data-bind="games.${idx}.platform.ar" value="${escapeHtml(game.platform && game.platform.ar)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">Platform (EN)</label>
                      <input type="text" dir="ltr" class="field-input" data-bind="games.${idx}.platform.en" value="${escapeHtml(game.platform && game.platform.en)}" />
                    </div>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="empty-state">الموقع يعرض حالياً بانر الألعاب الموحّد فقط (بدون قائمة ألعاب فردية). اضغط «+ إضافة لعبة جديدة» أعلاه إن أردت إظهار تشكيلة محددة وحالتها أسفل البانر.</div>`;

      panel.innerHTML = `
        <div>
          <span class="admin-kicker">GAMES BANNER &amp; ROSTERS</span>
          <h2 class="admin-title">التشكيلات والألعاب</h2>
          <p class="admin-subtitle">عدّل بانر الألعاب الموحّد، أو أضف/احذف ألعاباً فردية وبدّل حالتها بضغطة زر بين «مكتمل» و«مفتوح للتقديم».</p>
        </div>

        <div class="admin-subcard">
          <h3 class="item-card-title">بانر الألعاب الموحّد (يظهر دائماً في قسم الألعاب)</h3>
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="inp-gb-title-ar">العنوان (عربي)</label>
              <input id="inp-gb-title-ar" type="text" class="field-input" data-bind="gamesBanner.title.ar" value="${escapeHtml(banner.title && banner.title.ar)}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-gb-title-en">Title (EN)</label>
              <input id="inp-gb-title-en" type="text" dir="ltr" class="field-input" data-bind="gamesBanner.title.en" value="${escapeHtml(banner.title && banner.title.en)}" />
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-gb-desc-ar">الوصف (عربي)</label>
              <textarea id="inp-gb-desc-ar" class="field-textarea" data-bind="gamesBanner.desc.ar">${escapeHtml(banner.desc && banner.desc.ar)}</textarea>
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-gb-desc-en">Description (EN)</label>
              <textarea id="inp-gb-desc-en" dir="ltr" class="field-textarea" data-bind="gamesBanner.desc.en">${escapeHtml(banner.desc && banner.desc.en)}</textarea>
            </div>
          </div>
        </div>

        <div class="panel-head-row">
          <div>
            <h3 class="item-card-title">إدارة الألعاب والتشكيلات وحالة التقديم</h3>
            <p class="field-hint">تبديل فوري بضغطة زر بين «مكتمل» و«مفتوح للتقديم».</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-game">
            + إضافة لعبة جديدة
          </button>
        </div>

        <div class="items-stack">${gamesListHtml}</div>
      `;
    }

    renderOfficialsPanel() {
      const panel = document.getElementById("panel-officials");
      if (!panel || !this.data) return;
      const officials = this.data.officials || [];

      const listHtml = officials.length
        ? officials
            .map((off, idx) => {
              const thumbSrc = off.photo ? `./${escapeHtml(off.photo)}` : "./assets/logo.webp";
              return `
                <div class="admin-subcard">
                  <div class="item-card-header">
                    <div class="official-preview-row">
                      <img src="${thumbSrc}" alt="${escapeHtml(off.nameAr || "Official")}" class="official-thumb" />
                      <div>
                        <h4 class="item-card-title">${escapeHtml(off.nameAr || `مسؤول #${idx + 1}`)}</h4>
                        <span class="field-hint" dir="ltr">${escapeHtml(off.instagramHandle || off.nameEn || "")}</span>
                      </div>
                    </div>
                    <button type="button" class="btn btn-warn btn-sm" data-action="delete-official" data-index="${idx}">
                      حذف المسؤول
                    </button>
                  </div>

                  <div class="form-grid">
                    <div class="field">
                      <label class="field-label">الاسم (عربي)</label>
                      <input type="text" class="field-input" data-bind="officials.${idx}.nameAr" value="${escapeHtml(off.nameAr)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">Name (EN)</label>
                      <input type="text" dir="ltr" class="field-input" data-bind="officials.${idx}.nameEn" value="${escapeHtml(off.nameEn)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">شارة المنصب (عربي)</label>
                      <input type="text" class="field-input" data-bind="officials.${idx}.roleBadge.ar" value="${escapeHtml(off.roleBadge && off.roleBadge.ar)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">Role Badge (EN)</label>
                      <input type="text" dir="ltr" class="field-input" data-bind="officials.${idx}.roleBadge.en" value="${escapeHtml(off.roleBadge && off.roleBadge.en)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">الصفة الرسمية (عربي)</label>
                      <input type="text" class="field-input" data-bind="officials.${idx}.roleTitle.ar" value="${escapeHtml(off.roleTitle && off.roleTitle.ar)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">Official Role (EN)</label>
                      <input type="text" dir="ltr" class="field-input" data-bind="officials.${idx}.roleTitle.en" value="${escapeHtml(off.roleTitle && off.roleTitle.en)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">يوزر إنستغرام (Handle)</label>
                      <input type="text" dir="ltr" class="field-input" placeholder="@yabrak.sy" data-bind="officials.${idx}.instagramHandle" value="${escapeHtml(off.instagramHandle)}" />
                    </div>
                    <div class="field">
                      <label class="field-label">رابط إنستغرام (URL)</label>
                      <input type="url" dir="ltr" class="field-input" placeholder="https://www.instagram.com/yabrak.sy/" data-bind="officials.${idx}.instagramUrl" value="${escapeHtml(off.instagramUrl)}" />
                    </div>
                    <div class="field field--full">
                      <label class="field-label">مسار الصورة (مثال: assets/nour.webp أو فارغ للشعار)</label>
                      <input type="text" dir="ltr" class="field-input" data-bind="officials.${idx}.photo" value="${escapeHtml(off.photo)}" />
                    </div>
                    <div class="field field--full">
                      <label class="field-label">النبذة التعريفية (عربي)</label>
                      <textarea class="field-textarea" data-bind="officials.${idx}.desc.ar">${escapeHtml(off.desc && off.desc.ar)}</textarea>
                    </div>
                    <div class="field field--full">
                      <label class="field-label">Bio / Description (EN)</label>
                      <textarea dir="ltr" class="field-textarea" data-bind="officials.${idx}.desc.en">${escapeHtml(off.desc && off.desc.en)}</textarea>
                    </div>
                    <div class="field field--full">
                      <label class="field-label">المهام والصلاحيات (عربي)</label>
                      <textarea class="field-textarea" data-bind="officials.${idx}.responsibilities.ar">${escapeHtml(off.responsibilities && off.responsibilities.ar)}</textarea>
                    </div>
                    <div class="field field--full">
                      <label class="field-label">Key Responsibilities (EN)</label>
                      <textarea dir="ltr" class="field-textarea" data-bind="officials.${idx}.responsibilities.en">${escapeHtml(off.responsibilities && off.responsibilities.en)}</textarea>
                    </div>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="empty-state">لا يوجد مسؤولون مضافون حالياً.</div>`;

      panel.innerHTML = `
        <div class="panel-head-row">
          <div>
            <span class="admin-kicker">CLUB LEADERSHIP &amp; OFFICIALS</span>
            <h2 class="admin-title">الإدارة والمسؤولون</h2>
            <p class="admin-subtitle">تعديل الأسماء، المناصب، النبذ، وحسابات إنستغرام الرسمية (بما في ذلك @yabrak.sy و @mu7_msh).</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-official">
            + إضافة مسؤول
          </button>
        </div>
        <div class="items-stack">${listHtml}</div>
      `;
    }

    renderContentPanel() {
      const panel = document.getElementById("panel-content");
      if (!panel || !this.data) return;
      const achievements = this.data.achievements || [];
      const news = this.data.news || [];

      const achHtml = achievements.length
        ? achievements
            .map(
              (ach, idx) => `
              <div class="admin-subcard">
                <div class="item-card-header">
                  <h4 class="item-card-title">${escapeHtml(ach.game || `إنجاز #${idx + 1}`)}</h4>
                  <button type="button" class="btn btn-warn btn-sm" data-action="delete-achievement" data-index="${idx}">
                    حذف الإنجاز
                  </button>
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label class="field-label">اسم اللعبة</label>
                    <input type="text" dir="ltr" class="field-input" data-bind="achievements.${idx}.game" value="${escapeHtml(ach.game)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">المركز (عربي)</label>
                    <input type="text" class="field-input" data-bind="achievements.${idx}.placement.ar" value="${escapeHtml(ach.placement && ach.placement.ar)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">Placement (EN)</label>
                    <input type="text" dir="ltr" class="field-input" data-bind="achievements.${idx}.placement.en" value="${escapeHtml(ach.placement && ach.placement.en)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">الموسم / التاريخ (عربي)</label>
                    <input type="text" class="field-input" data-bind="achievements.${idx}.season.ar" value="${escapeHtml(ach.season && ach.season.ar)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">Season (EN)</label>
                    <input type="text" dir="ltr" class="field-input" data-bind="achievements.${idx}.season.en" value="${escapeHtml(ach.season && ach.season.en)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">اسم البطولة (عربي)</label>
                    <input type="text" class="field-input" data-bind="achievements.${idx}.tournament.ar" value="${escapeHtml(ach.tournament && ach.tournament.ar)}" />
                  </div>
                  <div class="field field--full">
                    <label class="field-label">Tournament (EN)</label>
                    <input type="text" dir="ltr" class="field-input" data-bind="achievements.${idx}.tournament.en" value="${escapeHtml(ach.tournament && ach.tournament.en)}" />
                  </div>
                  <div class="field field--full">
                    <label class="field-label">ملخص الإنجاز (عربي)</label>
                    <textarea class="field-textarea" data-bind="achievements.${idx}.summary.ar">${escapeHtml(ach.summary && ach.summary.ar)}</textarea>
                  </div>
                  <div class="field field--full">
                    <label class="field-label">Achievement Summary (EN)</label>
                    <textarea dir="ltr" class="field-textarea" data-bind="achievements.${idx}.summary.en">${escapeHtml(ach.summary && ach.summary.en)}</textarea>
                  </div>
                </div>
              </div>
            `
            )
            .join("")
        : `<div class="empty-state">لا توجد إنجازات مضافة حالياً.</div>`;

      const newsHtml = news.length
        ? news
            .map(
              (art, idx) => `
              <div class="admin-subcard">
                <div class="item-card-header">
                  <h4 class="item-card-title">${escapeHtml((art.title && art.title.ar) || `خبر #${idx + 1}`)}</h4>
                  <button type="button" class="btn btn-warn btn-sm" data-action="delete-news" data-index="${idx}">
                    حذف الخبر
                  </button>
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label class="field-label">التصنيف (عربي)</label>
                    <input type="text" class="field-input" data-bind="news.${idx}.tag.ar" value="${escapeHtml(art.tag && art.tag.ar)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">Tag (EN)</label>
                    <input type="text" dir="ltr" class="field-input" data-bind="news.${idx}.tag.en" value="${escapeHtml(art.tag && art.tag.en)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">التاريخ / الشارة (عربي)</label>
                    <input type="text" class="field-input" data-bind="news.${idx}.date.ar" value="${escapeHtml(art.date && art.date.ar)}" />
                  </div>
                  <div class="field">
                    <label class="field-label">Date (EN)</label>
                    <input type="text" dir="ltr" class="field-input" data-bind="news.${idx}.date.en" value="${escapeHtml(art.date && art.date.en)}" />
                  </div>
                  <div class="field field--full">
                    <label class="field-label">عنوان الخبر (عربي)</label>
                    <input type="text" class="field-input" data-bind="news.${idx}.title.ar" value="${escapeHtml(art.title && art.title.ar)}" />
                  </div>
                  <div class="field field--full">
                    <label class="field-label">Article Title (EN)</label>
                    <input type="text" dir="ltr" class="field-input" data-bind="news.${idx}.title.en" value="${escapeHtml(art.title && art.title.en)}" />
                  </div>
                  <div class="field field--full">
                    <label class="field-label">ملخص مختصر (عربي)</label>
                    <textarea class="field-textarea" data-bind="news.${idx}.summary.ar">${escapeHtml(art.summary && art.summary.ar)}</textarea>
                  </div>
                  <div class="field field--full">
                    <label class="field-label">Short Summary (EN)</label>
                    <textarea dir="ltr" class="field-textarea" data-bind="news.${idx}.summary.en">${escapeHtml(art.summary && art.summary.en)}</textarea>
                  </div>
                  <div class="field field--full">
                    <label class="field-label">التفاصيل الكاملة (عربي)</label>
                    <textarea class="field-textarea" data-bind="news.${idx}.fullText.ar">${escapeHtml(art.fullText && art.fullText.ar)}</textarea>
                  </div>
                  <div class="field field--full">
                    <label class="field-label">Full Article Text (EN)</label>
                    <textarea dir="ltr" class="field-textarea" data-bind="news.${idx}.fullText.en">${escapeHtml(art.fullText && art.fullText.en)}</textarea>
                  </div>
                </div>
              </div>
            `
            )
            .join("")
        : `<div class="empty-state">لا توجد أخبار مضافة حالياً.</div>`;

      panel.innerHTML = `
        <div class="panel-head-row">
          <div>
            <span class="admin-kicker">ACHIEVEMENTS &amp; TROPHIES</span>
            <h2 class="admin-title">إدارة الإنجازات الرسمية</h2>
            <p class="admin-subtitle">إضافة أو تعديل أو حذف إنجازات وبطولات نادي SilentApex بالعربية والإنجليزية.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-achievement">
            + إضافة إنجاز
          </button>
        </div>
        <div class="items-stack">${achHtml}</div>

        <div class="divider-line"></div>

        <div class="panel-head-row">
          <div>
            <span class="admin-kicker">CLUB NEWS &amp; DISPATCH</span>
            <h2 class="admin-title">إدارة الأخبار والإعلانات</h2>
            <p class="admin-subtitle">إضافة أو تعديل أو حذف أخبار النادي التي تظهر في قسم الأخبار والنافذة المنبثقة.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-news">
            + إضافة خبر جديد
          </button>
        </div>
        <div class="items-stack">${newsHtml}</div>
      `;
    }

    renderContactPanel() {
      const panel = document.getElementById("panel-contact");
      if (!panel || !this.data) return;
      const links = this.data.links;

      panel.innerHTML = `
        <div>
          <span class="admin-kicker">OFFICIAL CONTACT &amp; SOCIAL CHANNELS</span>
          <h2 class="admin-title">قنوات التواصل الرسمية</h2>
          <p class="admin-subtitle">تعديل البريد الإلكتروني وروابط Discord و YouTube و Instagram و Facebook و Kick (تتحدث تلقائياً في كامل الموقع).</p>
        </div>

        <div class="admin-subcard">
          <div class="form-grid">
            <div class="field field--full">
              <label class="field-label" for="inp-contact-email">البريد الإلكتروني الرسمي (Email)</label>
              <input id="inp-contact-email" type="email" dir="ltr" class="field-input" data-contact-key="email" value="${escapeHtml(links.email || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-contact-discord">رابط Discord</label>
              <input id="inp-contact-discord" type="url" dir="ltr" class="field-input" data-contact-key="discord" value="${escapeHtml(links.discord || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-contact-youtube">رابط YouTube</label>
              <input id="inp-contact-youtube" type="url" dir="ltr" class="field-input" data-contact-key="youtube" value="${escapeHtml(links.youtube || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-contact-instagram">رابط Instagram</label>
              <input id="inp-contact-instagram" type="url" dir="ltr" class="field-input" data-contact-key="instagram" value="${escapeHtml(links.instagram || "")}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-contact-facebook">رابط Facebook</label>
              <input id="inp-contact-facebook" type="url" dir="ltr" class="field-input" data-contact-key="facebook" value="${escapeHtml(links.facebook || "")}" />
            </div>
            <div class="field field--full">
              <label class="field-label" for="inp-contact-kick">رابط Kick</label>
              <input id="inp-contact-kick" type="url" dir="ltr" class="field-input" data-contact-key="kick" value="${escapeHtml(links.kick || "")}" />
            </div>
          </div>
        </div>
      `;
    }

    /* ------------------------------------------------------------------------
       NESTED PATH UPDATER & CONTACT CHANNEL SYNCHRONIZATION
       ------------------------------------------------------------------------ */
    setByPath(pathStr, value) {
      const keys = pathStr.split(".");
      let cursor = this.data;
      for (let i = 0; i < keys.length - 1; i += 1) {
        const key = /^\d+$/.test(keys[i]) ? Number(keys[i]) : keys[i];
        if (cursor[key] === undefined || cursor[key] === null) {
          cursor[key] = /^\d+$/.test(keys[i + 1]) ? [] : {};
        }
        cursor = cursor[key];
      }
      const last = /^\d+$/.test(keys[keys.length - 1])
        ? Number(keys[keys.length - 1])
        : keys[keys.length - 1];
      cursor[last] = value;
      this.markDirty(true);
    }

    updateContactKey(key, value) {
      const trimmed = String(value || "").trim();
      this.data.links[key] = trimmed;

      if (key === "email") {
        this.data.meta.email = trimmed;
        this.data.ui.ar.toastEmailCopied = `تم نسخ البريد الرسمي: ${trimmed}`;
        this.data.ui.en.toastEmailCopied = `Copied official email: ${trimmed}`;
      } else {
        const ch = (this.data.socialChannels || []).find((item) => item.id === key);
        if (ch) {
          ch.url = trimmed;
          if (key === "discord") {
            ch.handle = trimmed;
          }
        }
      }
      this.markDirty(true);
    }

    /* ------------------------------------------------------------------------
       BACKUP DOWNLOAD / COPY & GITHUB PUBLISH
       ------------------------------------------------------------------------ */
    getFormattedJson() {
      return JSON.stringify(this.data, null, 2) + "\n";
    }

    downloadBackupJson() {
      if (!this.data) return;
      const jsonStr = this.getFormattedJson();
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "club-data.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      this.showToast("تم تحميل نسخة احتياطية من club-data.json.");
    }

    copyBackupJson() {
      if (!this.data) return;
      const jsonStr = this.getFormattedJson();
      const fallback = () => {
        const ta = document.createElement("textarea");
        ta.value = jsonStr;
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
        navigator.clipboard.writeText(jsonStr).catch(fallback);
      } else {
        fallback();
      }
      this.showToast("تم نسخ كامل ملف club-data.json الاحتياطي إلى الحافظة.");
    }

    async handleConnectGitHub(e) {
      e.preventDefault();
      const owner = document.getElementById("gh-owner").value.trim();
      const repo = document.getElementById("gh-repo").value.trim();
      const branch = document.getElementById("gh-branch").value.trim() || "main";
      const token = document.getElementById("gh-token").value.trim();

      if (!owner || !repo || !token) {
        this.showConnectError("يرجى إدخال اسم المستخدم واسم المستودع ورمز الوصول (PAT).");
        return;
      }

      const btn = document.getElementById("connect-github-btn");
      btn.disabled = true;
      btn.textContent = "جاري الاتصال وجلب البيانات...";
      this.showConnectError("");

      try {
        const { sha, data } = await githubGetClubData({ owner, repo, branch, token });
        this.config = { owner, repo, branch, token };
        SafeStore.set(STORE_KEYS.owner, owner);
        SafeStore.set(STORE_KEYS.repo, repo);
        SafeStore.set(STORE_KEYS.branch, branch);
        SafeStore.set(STORE_KEYS.token, token);

        this.currentSha = sha;
        this.data = this.ensureDataSchema(data);
        this.openEditor("github");
        this.showToast("تم جلب data/club-data.json بنجاح من GitHub!");
      } catch (err) {
        this.showConnectError(err.message || "فشل الاتصال بمستودع GitHub.");
      } finally {
        btn.disabled = false;
        btn.textContent = "اتصال وجلب بيانات الموقع من GitHub";
      }
    }

    async handleLoadLocal() {
      const btn = document.getElementById("load-local-btn");
      btn.disabled = true;
      this.showConnectError("");

      try {
        let data;
        if (window.location.protocol === "file:" && window.SA_CLUB_DATA_FALLBACK) {
          data = JSON.parse(JSON.stringify(window.SA_CLUB_DATA_FALLBACK));
        } else {
          try {
            const res = await fetch(`./${DATA_FILE_PATH}?v=${Date.now()}`, { cache: "no-store" });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            data = await res.json();
          } catch (fetchErr) {
            if (window.SA_CLUB_DATA_FALLBACK) {
              data = JSON.parse(JSON.stringify(window.SA_CLUB_DATA_FALLBACK));
            } else {
              throw fetchErr;
            }
          }
        }
        this.currentSha = "";
        this.data = this.ensureDataSchema(data);
        this.openEditor("local");
        this.showToast("تم فتح البيانات المحلية — يمكنك التعديل وتنزيل/نسخ JSON احتياطي.");
      } catch (err) {
        this.showConnectError(
          "تعذّر تحميل data/club-data.json محلياً. تأكد من فتح الصفحة عبر خادم HTTP أو GitHub Pages."
        );
      } finally {
        btn.disabled = false;
      }
    }

    async handlePublish() {
      if (!this.data) return;

      if (this.mode !== "github" || !this.config.token || !this.config.owner || !this.config.repo) {
        this.showPublishBanner(
          `<span>⚠️ أنت حالياً في الوضع المحلي بدون توكن GitHub. اضغط «إعدادات GitHub» لإدخال التوكن والنشر المباشر، أو استخدم «تحميل/نسخ JSON احتياطي».</span>`,
          true
        );
        return;
      }

      const publishBtn = document.getElementById("publish-btn");
      publishBtn.disabled = true;
      publishBtn.textContent = "جاري الحفظ والنشر...";
      this.showPublishBanner("", false);

      try {
        const result = await githubPublishClubData(this.config, this.data);
        this.currentSha = result.sha || this.currentSha;
        this.markDirty(false);

        const commitLinkHtml = result.commitUrl
          ? `<a href="${escapeHtml(result.commitUrl)}" target="_blank" rel="noopener noreferrer">عرض سجل التعديل (Commit) على GitHub ↗</a>`
          : "";

        this.showPublishBanner(
          `<span>✅ تم استلام التعديل وحفظه بنجاح على مستودع GitHub! سيتحدث الموقع تلقائياً عبر GitHub Pages خلال 30–60 ثانية.</span>${commitLinkHtml}`,
          false
        );
        this.showToast("تم النشر بنجاح! سيتحدث الموقع خلال 30–60 ثانية.");
      } catch (err) {
        this.showPublishBanner(
          `<span>❌ ${escapeHtml(err.message || "تعذّر النشر على GitHub. تحقق من الاتصال بالإنترنت أو استخدم زر تحميل/نسخ JSON احتياطي.")}</span>`,
          true
        );
      } finally {
        publishBtn.disabled = false;
        publishBtn.textContent = "حفظ ونشر على الموقع";
      }
    }

    /* ------------------------------------------------------------------------
       EVENT BINDINGS
       ------------------------------------------------------------------------ */
    bindStaticEvents() {
      // Theme Toggle
      const themeBtn = document.getElementById("admin-theme-toggle");
      if (themeBtn) {
        themeBtn.addEventListener("click", () => {
          this.theme = this.theme === "dark" ? "light" : "dark";
          this.applyTheme();
        });
      }

      // Show/Hide Token Toggle
      const toggleTokenBtn = document.getElementById("toggle-token-visibility");
      if (toggleTokenBtn) {
        toggleTokenBtn.addEventListener("click", () => {
          const inp = document.getElementById("gh-token");
          if (!inp) return;
          inp.type = inp.type === "password" ? "text" : "password";
        });
      }

      // GitHub Connect Form
      const connectForm = document.getElementById("github-connect-form");
      if (connectForm) {
        connectForm.addEventListener("submit", (e) => this.handleConnectGitHub(e));
      }

      // Local Preview Button
      const localBtn = document.getElementById("load-local-btn");
      if (localBtn) {
        localBtn.addEventListener("click", () => this.handleLoadLocal());
      }

      // Logout & Clear Token Buttons
      ["clear-token-btn", "logout-clear-token-btn", "header-logout-btn"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", () => this.logoutAndClearToken());
      });

      // Edit Connection Settings Button
      const editConnBtn = document.getElementById("edit-connection-btn");
      if (editConnBtn) {
        editConnBtn.addEventListener("click", () => this.showConnectScreen());
      }

      // Publish & Backup Buttons
      const publishBtn = document.getElementById("publish-btn");
      if (publishBtn) publishBtn.addEventListener("click", () => this.handlePublish());

      const dlBtn = document.getElementById("download-backup-btn");
      if (dlBtn) dlBtn.addEventListener("click", () => this.downloadBackupJson());

      const copyBtn = document.getElementById("copy-backup-btn");
      if (copyBtn) copyBtn.addEventListener("click", () => this.copyBackupJson());

      // Tabs Navigation
      document.querySelectorAll(".tab-btn[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.switchTab(btn.getAttribute("data-tab") || "hero");
        });
      });

      // Delegated live inputs & actions inside editor shell
      const editorShell = document.getElementById("editor-shell");
      if (editorShell) {
        editorShell.addEventListener("input", (e) => {
          const target = e.target;
          if (!target || !this.data) return;
          const bindPath = target.getAttribute("data-bind");
          if (bindPath) {
            this.setByPath(bindPath, target.value);
            return;
          }
          const contactKey = target.getAttribute("data-contact-key");
          if (contactKey) {
            this.updateContactKey(contactKey, target.value);
          }
        });

        editorShell.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-action]");
          if (!btn || !this.data) return;
          const action = btn.getAttribute("data-action");
          const idx = Number(btn.getAttribute("data-index"));

          if (action === "add-game") {
            this.data.games.push({
              id: `game-${Date.now()}`,
              name: { ar: "لعبة جديدة", en: "New Title" },
              division: { ar: "التشكيلة الرسمية", en: "Official Roster" },
              platform: { ar: "حاسوب / موبايل", en: "PC / Mobile" },
              genre: { ar: "تنافسي", en: "Esports" },
              status: "open"
            });
            this.markDirty(true);
            this.renderGamesPanel();
          } else if (action === "delete-game" && !Number.isNaN(idx)) {
            this.data.games.splice(idx, 1);
            this.markDirty(true);
            this.renderGamesPanel();
          } else if (action === "toggle-game-status" && !Number.isNaN(idx)) {
            const item = this.data.games[idx];
            if (item) {
              item.status = item.status === "open" ? "full" : "open";
              this.markDirty(true);
              this.renderGamesPanel();
            }
          } else if (action === "add-official") {
            this.data.officials.push({
              id: `official-${Date.now()}`,
              nameAr: "مسؤول جديد",
              nameEn: "New Official",
              photo: "",
              roleBadge: { ar: "إدارة النادي", en: "CLUB MANAGEMENT" },
              roleTitle: { ar: "الصفة الرسمية", en: "Official Role" },
              department: { ar: "الإدارة", en: "Management" },
              focusArea: { ar: "نطاق الإشراف", en: "Focus Area" },
              instagramUrl: "",
              instagramHandle: "",
              instagramLabel: { ar: "حساب إنستغرام", en: "Instagram Profile" },
              desc: { ar: "نبذة مختصرة عن المسؤول.", en: "Short biography." },
              responsibilities: { ar: "المهام الرئيسية.", en: "Key responsibilities." }
            });
            this.markDirty(true);
            this.renderOfficialsPanel();
          } else if (action === "delete-official" && !Number.isNaN(idx)) {
            this.data.officials.splice(idx, 1);
            this.markDirty(true);
            this.renderOfficialsPanel();
          } else if (action === "add-achievement") {
            this.data.achievements.unshift({
              id: `ach-${Date.now()}`,
              placement: { ar: "المركز الأول • Champion", en: "1st Place • Champion" },
              season: { ar: "الموسم الجديد", en: "New Season" },
              game: "Game Title",
              tournament: {
                ar: "الدوري السوري الرقمي للرياضات الإلكترونية",
                en: "Syrian Digital Esports League"
              },
              summary: {
                ar: "وصف مختصر للإنجاز.",
                en: "Short summary of the achievement."
              }
            });
            this.markDirty(true);
            this.renderContentPanel();
          } else if (action === "delete-achievement" && !Number.isNaN(idx)) {
            this.data.achievements.splice(idx, 1);
            this.markDirty(true);
            this.renderContentPanel();
          } else if (action === "add-news") {
            this.data.news.unshift({
              id: `news-${Date.now()}`,
              tag: { ar: "خبر رسمي", en: "Official News" },
              date: { ar: "جديد", en: "New" },
              title: { ar: "عنوان الخبر الجديد", en: "New Announcement Title" },
              summary: { ar: "ملخص مختصر للخبر.", en: "Short news summary." },
              fullText: { ar: "التفاصيل الكاملة للخبر.", en: "Full announcement details." }
            });
            this.markDirty(true);
            this.renderContentPanel();
          } else if (action === "delete-news" && !Number.isNaN(idx)) {
            this.data.news.splice(idx, 1);
            this.markDirty(true);
            this.renderContentPanel();
          }
        });
      }
    }
  }

  new SilentApexAdmin();
})();
