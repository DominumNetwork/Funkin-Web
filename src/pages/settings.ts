import { currentProfile, allRoles, openAuthModal } from "../main";
import { supabase } from "../lib/supabase";
import { handleFirestoreError, OperationType } from "../lib/ErrorHandler";
import { escapeHtml } from "../lib/ui";

type SettingsTab = "appearance" | "cloak" | "launcher" | "profile";

interface ThemeSwatch {
  id: string;
  label: string;
  gradient: string;
  solid: string;
  light: string;
  border: string;
  glow: string;
}

const DEFAULT_ICON_PATH = "/assets/logo.png";

const THEME_SWATCHES: ThemeSwatch[] = [
  {
    id: "gradient",
    label: "Icon Gradient",
    gradient: "linear-gradient(135deg, #2563eb 0%, #7c3aed 52%, #d946ef 100%)",
    solid: "#7c3aed",
    light: "#c084fc",
    border: "#8b5cf6",
    glow: "rgba(124, 58, 237, 0.22)",
  },
  {
    id: "blue",
    label: "Electric Blue",
    gradient: "linear-gradient(135deg, #1d4ed8 0%, #3b82f6 55%, #38bdf8 100%)",
    solid: "#3b82f6",
    light: "#93c5fd",
    border: "#60a5fa",
    glow: "rgba(59, 130, 246, 0.22)",
  },
  {
    id: "violet",
    label: "Deep Violet",
    gradient: "linear-gradient(135deg, #5b21b6 0%, #7c3aed 55%, #a855f7 100%)",
    solid: "#7c3aed",
    light: "#c4b5fd",
    border: "#8b5cf6",
    glow: "rgba(139, 92, 246, 0.22)",
  },
  {
    id: "magenta",
    label: "Magenta",
    gradient: "linear-gradient(135deg, #a21caf 0%, #d946ef 55%, #ec4899 100%)",
    solid: "#d946ef",
    light: "#f0abfc",
    border: "#e879f9",
    glow: "rgba(217, 70, 239, 0.22)",
  },
  {
    id: "red",
    label: "Crimson",
    gradient: "linear-gradient(135deg, #dc2626 0%, #ef4444 55%, #f43f5e 100%)",
    solid: "#ef4444",
    light: "#fca5a5",
    border: "#f87171",
    glow: "rgba(239, 68, 68, 0.22)",
  },
  {
    id: "orange",
    label: "Solar",
    gradient: "linear-gradient(135deg, #ea580c 0%, #f97316 55%, #f59e0b 100%)",
    solid: "#f97316",
    light: "#fdba74",
    border: "#fb923c",
    glow: "rgba(249, 115, 22, 0.22)",
  },
  {
    id: "gold",
    label: "Gold",
    gradient: "linear-gradient(135deg, #d97706 0%, #eab308 55%, #facc15 100%)",
    solid: "#eab308",
    light: "#fde047",
    border: "#facc15",
    glow: "rgba(234, 179, 8, 0.22)",
  },
  {
    id: "emerald",
    label: "Emerald",
    gradient: "linear-gradient(135deg, #059669 0%, #10b981 55%, #34d399 100%)",
    solid: "#10b981",
    light: "#6ee7b7",
    border: "#34d399",
    glow: "rgba(16, 185, 129, 0.22)",
  },
  {
    id: "cyan",
    label: "Cyan",
    gradient: "linear-gradient(135deg, #0284c7 0%, #06b6d4 55%, #22d3ee 100%)",
    solid: "#06b6d4",
    light: "#67e8f9",
    border: "#22d3ee",
    glow: "rgba(6, 182, 212, 0.22)",
  },
  {
    id: "indigo",
    label: "Indigo",
    gradient: "linear-gradient(135deg, #3730a3 0%, #4f46e5 55%, #6366f1 100%)",
    solid: "#6366f1",
    light: "#a5b4fc",
    border: "#818cf8",
    glow: "rgba(99, 102, 241, 0.22)",
  },
  {
    id: "pink",
    label: "Pink",
    gradient: "linear-gradient(135deg, #db2777 0%, #ec4899 55%, #f472b6 100%)",
    solid: "#ec4899",
    light: "#f9a8d4",
    border: "#f472b6",
    glow: "rgba(236, 72, 153, 0.22)",
  },
  {
    id: "mono",
    label: "Monochrome",
    gradient: "linear-gradient(135deg, #3f3f46 0%, #52525b 55%, #71717a 100%)",
    solid: "#71717a",
    light: "#d4d4d8",
    border: "#a1a1aa",
    glow: "rgba(113, 113, 122, 0.22)",
  },
];

const CLOAK_PRESETS = [
  { label: "Default", title: "Funkin' Web", icon: DEFAULT_ICON_PATH },
  { label: "Google", title: "Google", icon: "https://www.google.com/favicon.ico" },
  { label: "Google Drive", title: "Google Drive", icon: "https://ssl.gstatic.com/images/branding/product/1x/drive_2020q4_32dp.png" },
  { label: "Docs", title: "Google Docs", icon: "https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico" },
  { label: "IXL", title: "IXL", icon: "https://www.ixl.com/ixl-favicon.png" },
  { label: "Canvas", title: "Canvas", icon: "https://du11hjcvx0uqb.cloudfront.net/br/dist/images/favicon-e10d657a73.ico" },
  { label: "Classlink", title: "Classlink", icon: "https://launchpad.classlink.com/favicon.ico" },
  { label: "Classroom", title: "Home", icon: "https://ssl.gstatic.com/classroom/favicon.png" },
  { label: "Slides", title: "Slides", icon: "https://ssl.gstatic.com/docs/presentations/images/favicon5.ico" },
  { label: "Forums", title: "Forums", icon: "https://styles.redditmedia.com/t5_2qihq/styles/communityIcon_7k9udk8msh3d1.png" },
];

function resolveSelectedThemeId(): string {
  const stored = localStorage.getItem("ps_theme_hue");
  if (!stored || stored === "0") return "gradient";
  const matched = THEME_SWATCHES.find((s) => s.id === stored);
  if (matched) return matched.id;
  if (stored === "-1") return "mono";
  return "gradient";
}

export function renderSettings(container: HTMLElement) {
  let activeTab: SettingsTab = currentProfile ? "profile" : "appearance";
  const currentThemeId = resolveSelectedThemeId();
  const savedCloakTitle = localStorage.getItem("ps_cloak_title") || "";
  const savedCloakIcon = localStorage.getItem("ps_cloak_icon") || "";

  const profilePanelHtml = currentProfile
    ? `
      <div class="space-y-5">
        <div>
          <h2 class="text-lg font-bold text-white">Profile Display</h2>
          <p class="text-xs text-zinc-400 mt-0.5">Customize your bio, comment display role, and public links.</p>
        </div>

        <div class="space-y-4 pt-2 border-t border-(--fw-border)">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">About Me</label>
            <textarea id="profile-aboutme" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" rows="3" placeholder="Tell us about yourself...">${escapeHtml(currentProfile.aboutMe || "")}</textarea>
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Display Role (Shown next to your name in comments)</label>
            <select id="profile-displayrole" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none">
              <option value="" ${!currentProfile.displayRole ? "selected" : ""}>Member</option>
              ${(currentProfile.roles || [])
                .map((rid) => {
                  const roleData = allRoles.find((r) => r.id === rid);
                  if (!roleData) return "";
                  return `<option value="${escapeHtml(rid)}" ${currentProfile.displayRole === rid ? "selected" : ""}>${escapeHtml(roleData.name)}</option>`;
                })
                .join("")}
            </select>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400">Connections (Discord, YouTube, X, etc.)</label>
              <button type="button" id="btn-add-conn" class="text-xs font-bold bg-(--fw-surface-2) hover:bg-(--fw-border) border border-[#342c61] text-zinc-200 px-2.5 py-1 rounded transition-colors">+ Add Link</button>
            </div>
            <div id="connections-list" class="space-y-2">
              ${(currentProfile.connections || [])
                .map(
                  (conn) => `
                <div class="flex gap-2 connection-item">
                  <input type="url" value="${escapeHtml(conn)}" class="flex-1 bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none connection-input" placeholder="https://..." />
                  <button type="button" class="bg-(--fw-surface-2) hover:bg-rose-600/20 border border-[#342c61] hover:border-rose-500/50 text-zinc-300 hover:text-rose-400 px-3 py-2 rounded-md text-xs font-bold btn-remove-conn">Remove</button>
                </div>
              `,
                )
                .join("")}
            </div>
          </div>

          <div class="pt-2">
            <button id="btn-save-profile" class="bg-fw-gradient text-white font-bold py-2.5 px-5 rounded-md text-sm transition-all disabled:opacity-50">
              Save Profile Settings
            </button>
          </div>
        </div>
      </div>
    `
    : `
      <div class="py-10 text-center space-y-3">
        <p class="text-sm text-zinc-400">Log in to configure your bio, display role, and public connection links.</p>
        <button id="btn-settings-login" class="px-4 py-2 rounded-md bg-fw-gradient text-white text-sm font-bold transition-all">Log In</button>
      </div>
    `;

  container.innerHTML = `
    <div class="max-w-5xl mx-auto px-4 sm:px-6 py-8 w-full">
      <div class="pb-6 mb-6 border-b border-(--fw-border)">
        <h1 class="font-display text-3xl font-extrabold text-white uppercase tracking-tight">Settings</h1>
        <p class="text-sm text-zinc-400 mt-1">Manage profile display, gradient accent themes, tab cloaking, and stealth containers.</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start">
        <nav class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-2 flex lg:flex-col gap-1 overflow-x-auto">
          <button data-tab="profile" class="settings-nav-btn text-left px-3 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors">Profile Display</button>
          <button data-tab="appearance" class="settings-nav-btn text-left px-3 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors">Accent Themes</button>
          <button data-tab="cloak" class="settings-nav-btn text-left px-3 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors">Tab Cloak</button>
          <button data-tab="launcher" class="settings-nav-btn text-left px-3 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors">Stealth Launcher</button>
        </nav>

        <div class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6">
          <section id="settings-panel-profile" class="settings-panel hidden">
            ${profilePanelHtml}
          </section>

          <section id="settings-panel-appearance" class="settings-panel hidden space-y-5">
            <div>
              <h2 class="text-lg font-bold text-white">Accent Theme</h2>
              <p class="text-xs text-zinc-400 mt-0.5">Choose a gradient accent palette for buttons and highlights without altering mod artwork or gameplay.</p>
            </div>

            <div class="grid grid-cols-3 sm:grid-cols-6 gap-3 pt-2 border-t border-(--fw-border)">
              ${THEME_SWATCHES.map(
                (s) => `
                <button
                  type="button"
                  class="theme-btn group flex flex-col items-center gap-1.5 p-2.5 rounded-md border ${
                    currentThemeId === s.id
                      ? "border-white bg-(--fw-surface-2)"
                      : "border-(--fw-border) bg-(--fw-well) hover:border-[#4c408b]"
                  } transition-colors"
                  data-theme="${s.id}"
                  title="${s.label}"
                >
                  <span class="w-8 h-8 rounded-md block border border-white/15" style="background-image: ${s.gradient}"></span>
                  <span class="text-[11px] font-semibold text-zinc-400 group-hover:text-white truncate max-w-full">${s.label}</span>
                </button>
              `,
              ).join("")}
            </div>
          </section>

          <section id="settings-panel-cloak" class="settings-panel hidden space-y-5">
            <div>
              <h2 class="text-lg font-bold text-white">Tab Cloak</h2>
              <p class="text-xs text-zinc-400 mt-0.5">Disguise your browser tab title and favicon using presets or a custom identity.</p>
            </div>

            <div class="pt-2 border-t border-(--fw-border) space-y-5">
              <div>
                <div class="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">Quick Presets</div>
                <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  ${CLOAK_PRESETS.map(
                    (p) => `
                    <button
                      type="button"
                      class="btn-cloak flex items-center gap-2 bg-(--fw-well) border border-(--fw-border) hover-border-fw-accent text-zinc-200 hover:text-white rounded-md px-3 py-2 text-xs font-semibold transition-colors text-left"
                      data-title="${escapeHtml(p.title)}"
                      data-icon="${escapeHtml(p.icon)}"
                    >
                      <img src="${escapeHtml(p.icon)}" alt="" class="w-4 h-4 rounded-sm shrink-0 object-contain" />
                      <span class="truncate">${escapeHtml(p.label)}</span>
                    </button>
                  `,
                  ).join("")}
                </div>
              </div>

              <div class="space-y-3 pt-4 border-t border-(--fw-border)">
                <div class="text-xs font-bold uppercase tracking-wider text-zinc-400">Custom Tab Cloak</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-zinc-400 mb-1">Custom Title</label>
                    <input type="text" id="cloak-title-input" value="${escapeHtml(savedCloakTitle)}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" placeholder="My custom title" />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-zinc-400 mb-1">Custom Favicon URL</label>
                    <input type="url" id="cloak-icon-input" value="${escapeHtml(savedCloakIcon)}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" placeholder="https://..." />
                  </div>
                </div>
                <button id="btn-apply-custom-cloak" class="bg-fw-gradient text-white font-bold px-5 py-2 rounded-md text-sm transition-all">
                  Apply Custom Cloak
                </button>
              </div>
            </div>
          </section>

          <section id="settings-panel-launcher" class="settings-panel hidden space-y-5">
            <div>
              <h2 class="text-lg font-bold text-white">Stealth Launcher</h2>
              <p class="text-xs text-zinc-400 mt-0.5">Launch Funkin' Web inside an isolated container tab using your saved Tab Cloak title and icon.</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-(--fw-border)">
              <button id="btn-open-about-blank" class="bg-(--fw-well) border border-(--fw-border) hover-border-fw-accent text-left rounded-md p-4 transition-colors">
                <div class="text-sm font-bold text-white mb-1">about:blank</div>
                <div class="text-xs text-zinc-400">Opens inside a blank iframe window with no URL history entry.</div>
              </button>
              <button id="btn-open-blob" class="bg-(--fw-well) border border-(--fw-border) hover-border-fw-accent text-left rounded-md p-4 transition-colors">
                <div class="text-sm font-bold text-white mb-1">Blob Container</div>
                <div class="text-xs text-zinc-400">Generates a temporary local Blob document wrapper.</div>
              </button>
              <button id="btn-open-dataurl" class="bg-(--fw-well) border border-(--fw-border) hover-border-fw-accent text-left rounded-md p-4 transition-colors">
                <div class="text-sm font-bold text-white mb-1">Data URL</div>
                <div class="text-xs text-zinc-400">Encodes the wrapper directly in a self-contained Data URI.</div>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  `;

  const navBtns = container.querySelectorAll(".settings-nav-btn");
  const panels = container.querySelectorAll(".settings-panel");

  function setTab(tab: SettingsTab) {
    activeTab = tab;
    navBtns.forEach((btn) => {
      const isSelected = btn.getAttribute("data-tab") === activeTab;
      btn.className = isSelected
        ? "settings-nav-btn text-left px-3 py-2 rounded-md text-sm font-bold whitespace-nowrap bg-fw-gradient text-white transition-all"
        : "settings-nav-btn text-left px-3 py-2 rounded-md text-sm font-semibold whitespace-nowrap text-zinc-400 hover:text-white hover:bg-(--fw-surface-2) transition-colors";
    });
    panels.forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== `settings-panel-${activeTab}`);
    });
  }

  navBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setTab(btn.getAttribute("data-tab") as SettingsTab);
    });
  });
  setTab(activeTab);

  document.getElementById("btn-settings-login")?.addEventListener("click", openAuthModal);

  container.querySelectorAll(".btn-cloak").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const t = e.currentTarget as HTMLButtonElement;
      setTabCloak(t.dataset.title || "Funkin' Web", t.dataset.icon || DEFAULT_ICON_PATH);
    });
  });

  document.getElementById("btn-apply-custom-cloak")?.addEventListener("click", () => {
    const t = (document.getElementById("cloak-title-input") as HTMLInputElement).value;
    const i = (document.getElementById("cloak-icon-input") as HTMLInputElement).value;
    setTabCloak(t || "Funkin' Web", i || DEFAULT_ICON_PATH);
  });

  const connectionsList = document.getElementById("connections-list");
  document.getElementById("btn-add-conn")?.addEventListener("click", () => {
    if (!connectionsList) return;
    const div = document.createElement("div");
    div.className = "flex gap-2 connection-item";
    div.innerHTML = `
      <input type="url" value="" class="flex-1 bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none connection-input" placeholder="https://..." />
      <button type="button" class="bg-(--fw-surface-2) hover:bg-rose-600/20 border border-[#342c61] hover:border-rose-500/50 text-zinc-300 hover:text-rose-400 px-3 py-2 rounded-md text-xs font-bold btn-remove-conn">Remove</button>
    `;
    connectionsList.appendChild(div);
  });

  connectionsList?.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (target.classList.contains("btn-remove-conn")) {
      target.closest(".connection-item")?.remove();
    }
  });

  document.getElementById("btn-save-profile")?.addEventListener("click", async () => {
    if (!currentProfile) return;
    const aboutMe = (document.getElementById("profile-aboutme") as HTMLTextAreaElement).value;
    const displayRole = (document.getElementById("profile-displayrole") as HTMLSelectElement).value;

    const connections: string[] = [];
    document.querySelectorAll(".connection-input").forEach((inp) => {
      const val = (inp as HTMLInputElement).value.trim();
      if (val && val.startsWith("http")) connections.push(val);
    });

    const btn = document.getElementById("btn-save-profile") as HTMLButtonElement;
    try {
      btn.textContent = "Saving...";
      btn.disabled = true;

      const { error } = await supabase
        .from("users")
        .update({
          aboutMe,
          displayRole,
          connections,
          updatedAt: new Date().toISOString(),
        })
        .eq("userId", currentProfile.userId);

      if (error) throw error;

      currentProfile.aboutMe = aboutMe;
      currentProfile.displayRole = displayRole;
      currentProfile.connections = connections;

      btn.textContent = "Saved!";
      setTimeout(() => {
        btn.textContent = "Save Profile Settings";
        btn.disabled = false;
      }, 2000);
    } catch (err) {
      btn.textContent = "Save Profile Settings";
      btn.disabled = false;
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentProfile.userId}`);
    }
  });

  document.getElementById("btn-open-about-blank")?.addEventListener("click", () => {
    const win = window.open("about:blank", "_blank");
    if (!win) return;
    const iframe = win.document.createElement("iframe");
    iframe.src = window.location.href;
    iframe.style.width = "100vw";
    iframe.style.height = "100vh";
    iframe.style.border = "none";
    iframe.style.margin = "0";
    iframe.style.padding = "0";

    const cTitle = localStorage.getItem("ps_cloak_title") || "Funkin' Web";
    const cIcon = localStorage.getItem("ps_cloak_icon") || DEFAULT_ICON_PATH;
    win.document.title = cTitle;
    const link = win.document.createElement("link");
    link.rel = "icon";
    link.href = cIcon;
    win.document.head.appendChild(link);

    win.document.body.style.margin = "0";
    win.document.body.style.overflow = "hidden";
    win.document.body.appendChild(iframe);
  });

  document.getElementById("btn-open-blob")?.addEventListener("click", () => {
    const cTitle = localStorage.getItem("ps_cloak_title") || "Funkin' Web";
    const cIcon = localStorage.getItem("ps_cloak_icon") || DEFAULT_ICON_PATH;

    const html = `<html>
      <head>
        <title>${escapeHtml(cTitle)}</title>
        <link rel="icon" href="${escapeHtml(cIcon)}" />
      </head>
      <body style="margin:0;overflow:hidden;">
        <iframe src="${escapeHtml(window.location.href)}" style="width:100vw;height:100vh;border:none;margin:0;padding:0;"></iframe>
      </body>
    </html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  });

  document.getElementById("btn-open-dataurl")?.addEventListener("click", () => {
    const cTitle = localStorage.getItem("ps_cloak_title") || "Funkin' Web";
    const cIcon = localStorage.getItem("ps_cloak_icon") || DEFAULT_ICON_PATH;

    const html = `<html>
      <head>
        <title>${escapeHtml(cTitle)}</title>
        <link rel="icon" href="${escapeHtml(cIcon)}" />
      </head>
      <body style="margin:0;overflow:hidden;">
        <iframe src="${escapeHtml(window.location.href)}" style="width:100vw;height:100vh;border:none;margin:0;padding:0;"></iframe>
      </body>
    </html>`;
    const dataUrl = "data:text/html;base64," + btoa(unescape(encodeURIComponent(html)));
    window.open(dataUrl, "_blank");
  });

  container.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = e.currentTarget as HTMLButtonElement;
      const themeId = target.dataset.theme || "gradient";
      localStorage.setItem("ps_theme_hue", themeId);
      applyTheme();
      container.querySelectorAll(".theme-btn").forEach((b) => {
        const isSel = b.getAttribute("data-theme") === themeId;
        b.classList.toggle("border-white", isSel);
        b.classList.toggle("bg-(--fw-surface-2)", isSel);
        b.classList.toggle("border-(--fw-border)", !isSel);
        b.classList.toggle("bg-(--fw-well)", !isSel);
      });
    });
  });
}

export function setTabCloak(title: string, iconUrl: string) {
  document.title = title;
  let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  link.href = iconUrl;

  localStorage.setItem("ps_cloak_title", title);
  localStorage.setItem("ps_cloak_icon", iconUrl);
}

export function applyTheme() {
  document.documentElement.style.filter = "none";

  const oldStyle = document.getElementById("ps-theme-style");
  if (oldStyle) oldStyle.remove();

  const themeId = resolveSelectedThemeId();
  const swatch = THEME_SWATCHES.find((s) => s.id === themeId) || THEME_SWATCHES[0];

  const style = document.createElement("style");
  style.id = "ps-theme-style";
  style.textContent = `:root {
  --fw-accent-gradient: ${swatch.gradient};
  --fw-accent-solid: ${swatch.solid};
  --fw-accent-light: ${swatch.light};
  --fw-accent-border: ${swatch.border};
  --fw-accent-glow: ${swatch.glow};
}`;
  document.head.appendChild(style);
}

export function initSavedCloak() {
  const title = localStorage.getItem("ps_cloak_title");
  const icon = localStorage.getItem("ps_cloak_icon");
  if (title || icon) {
    setTabCloak(title || "Funkin' Web", icon || DEFAULT_ICON_PATH);
  }
  applyTheme();
}
