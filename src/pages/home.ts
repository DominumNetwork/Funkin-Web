import { supabase, supabasePublic } from "../lib/supabase";
import { Mod } from "../lib/types";
import { createModCardElement, escapeHtml } from "../lib/ui";
import { currentUser, setCleanupCurrentPage } from "../main";

type FilterType = "all" | "verified" | "unverified" | "favorites";
type SortType = "newest" | "plays" | "likes" | "favorites";

export function renderHome(container: HTMLElement) {
  container.innerHTML = `
    <div class="flex-1 flex flex-col">
      <div id="global-announcement-container"></div>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 mb-6 border-b border-(--fw-border)">
          <div>
            <div class="flex items-center gap-2 mb-1.5">
              <img src="/assets/logo.png" alt="" class="w-4 h-4 object-contain" />
              <span class="text-[11px] font-bold uppercase tracking-widest text-fw-accent">Browser Arcade</span>
            </div>
            <h1 class="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight uppercase">
              Browse Mods
            </h1>
            <p class="text-sm text-zinc-400 mt-1">
              Instant HTML5 Friday Night Funkin' mods playable directly in your browser.
            </p>
          </div>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div class="relative flex-1 sm:w-64">
              <svg class="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <input
                id="home-search"
                type="text"
                placeholder="Search mods or creators..."
                class="w-full bg-(--fw-surface) border border-(--fw-border) focus-fw-accent rounded-md pl-9 pr-3 py-2 text-sm text-white placeholder-zinc-500 transition-colors"
              />
            </div>

            <select
              id="home-sort"
              aria-label="Sort mods"
              class="bg-(--fw-surface) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm font-semibold text-zinc-200 transition-colors"
            >
              <option value="newest">Sort: Newest</option>
              <option value="plays">Sort: Most Played</option>
              <option value="likes">Sort: Most Liked</option>
              <option value="favorites">Sort: Most Favorited</option>
            </select>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div class="inline-flex flex-wrap items-center bg-(--fw-surface) border border-(--fw-border) rounded-md p-1 gap-1">
            <button id="filter-all" class="px-3.5 py-1.5 rounded text-xs sm:text-sm font-bold transition-all bg-fw-gradient text-white">All Mods</button>
            <button id="filter-verified" class="px-3.5 py-1.5 rounded text-xs sm:text-sm font-bold transition-colors text-zinc-400 hover:text-white">Verified</button>
            <button id="filter-unverified" class="px-3.5 py-1.5 rounded text-xs sm:text-sm font-bold transition-colors text-zinc-400 hover:text-white">Unverified</button>
            <button id="filter-favorites" class="px-3.5 py-1.5 rounded text-xs sm:text-sm font-bold transition-colors text-zinc-400 hover:text-white">My Favorites</button>
          </div>

          <div id="home-count" class="text-xs font-mono text-zinc-400 tabular-nums">
            Loading catalog...
          </div>
        </div>

        <div id="home-loader" class="flex justify-center py-16">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-(--fw-border) border-t-violet-500"></div>
        </div>

        <div id="home-mod-grid" class="hidden grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 w-full">
        </div>
      </div>
    </div>
  `;

  const loader = document.getElementById("home-loader")!;
  const grid = document.getElementById("home-mod-grid")!;
  const countEl = document.getElementById("home-count")!;
  const searchInput = document.getElementById("home-search") as HTMLInputElement;
  const sortSelect = document.getElementById("home-sort") as HTMLSelectElement;

  const btnAll = document.getElementById("filter-all")!;
  const btnVerified = document.getElementById("filter-verified")!;
  const btnUnverified = document.getElementById("filter-unverified")!;
  const btnFavs = document.getElementById("filter-favorites")!;

  let currentFilter: FilterType = "all";
  let currentSort: SortType = "newest";
  let searchQuery = "";
  let cachedMods: Mod[] = [];
  let hasLoaded = false;
  let isDisposed = false;

  function renderGrid() {
    if (!hasLoaded || isDisposed) return;
    loader.classList.add("hidden");
    grid.classList.remove("hidden");
    grid.innerHTML = "";

    const term = searchQuery.trim().toLowerCase();
    const filtered = cachedMods.filter((mod) => {
      if (currentFilter === "all" && mod.verified === false) return false;
      if (currentFilter === "favorites" && mod.verified === false) return false;
      if (term) {
        const title = (mod.title || "").toLowerCase();
        const uploader = (mod.uploaderName || "").toLowerCase();
        if (!title.includes(term) && !uploader.includes(term)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (currentSort === "plays") return (b.plays || 0) - (a.plays || 0);
      if (currentSort === "likes") return (b.likes || 0) - (a.likes || 0);
      if (currentSort === "favorites") return (b.favorites || 0) - (a.favorites || 0);
      return 0;
    });

    countEl.textContent = `${sorted.length} ${sorted.length === 1 ? "mod" : "mods"}`;

    if (sorted.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full py-14 text-center text-zinc-500 bg-(--fw-surface) border border-dashed border-(--fw-border) rounded-lg text-sm">
          No mods match your current filter.
        </div>
      `;
      return;
    }

    sorted.forEach((mod) => {
      grid.appendChild(createModCardElement(mod));
    });
  }

  async function loadMods() {
    hasLoaded = false;
    loader.classList.remove("hidden");
    grid.classList.add("hidden");
    grid.innerHTML = "";
    countEl.textContent = "Loading catalog...";

    if (currentFilter === "favorites" && !currentUser) {
      hasLoaded = true;
      loader.classList.add("hidden");
      grid.classList.remove("hidden");
      countEl.textContent = "0 mods";
      grid.innerHTML = `
        <div class="col-span-full py-14 text-center text-zinc-400 bg-(--fw-surface) border border-dashed border-(--fw-border) rounded-lg text-sm">
          Log in to view your favorited mods.
        </div>
      `;
      return;
    }

    try {
      const buildQuery = (client: typeof supabase) => {
        let qb = client
          .from("mods")
          .select(
            "id, title, uploaderId, uploaderName, coverImageUrl, verified, likes, dislikes, favorites, plays, favoritedBy, likedBy, dislikedBy, createdAt",
          )
          .order("createdAt", { ascending: false });

        if (currentFilter === "favorites" && currentUser) {
          qb = qb.contains("favoritedBy", [currentUser.uid]);
        } else if (currentFilter === "verified") {
          qb = qb.eq("verified", true);
        } else if (currentFilter === "unverified") {
          qb = qb.eq("verified", false);
        }
        return qb;
      };

      let { data, error } = await buildQuery(supabase);
      if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
        const fallback = await buildQuery(supabasePublic);
        data = fallback.data;
        error = fallback.error;
      }
      if (isDisposed) return;
      if (error) throw error;

      cachedMods = (data || []) as Mod[];
      hasLoaded = true;
      renderGrid();
    } catch (err) {
      if (isDisposed) return;
      console.error("Supabase Error:", err);
      countEl.textContent = "Unavailable";
      loader.innerHTML = '<p class="text-rose-400 text-sm font-semibold">Error loading mods.</p>';
    }
  }

  function renderAnnouncement(data: { text?: string; timestamp?: number } | null) {
    const annContainer = document.getElementById("global-announcement-container");
    if (!annContainer) return;
    if (data && data.text && typeof data.timestamp === "number") {
      const ageHours = (Date.now() - data.timestamp) / (1000 * 60 * 60);
      if (ageHours < 62) {
        annContainer.innerHTML = `
          <div class="w-full bg-(--fw-surface) border-b border-(--fw-border) py-3 px-4 sm:px-6">
            <div class="max-w-7xl mx-auto flex items-center justify-center gap-2.5 text-sm text-zinc-200 text-center">
              <span class="px-1.5 py-0.5 rounded bg-fw-gradient text-white text-[10px] font-bold uppercase tracking-wider shrink-0">Notice</span>
              <span class="font-medium">${escapeHtml(data.text)}</span>
            </div>
          </div>
        `;
        return;
      }
    }
    annContainer.innerHTML = "";
  }

  async function loadAnnouncement() {
    try {
      let { data, error } = await supabase
        .from("system_settings")
        .select("text, timestamp")
        .eq("id", "announcement")
        .maybeSingle();
      if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
        const fallback = await supabasePublic
          .from("system_settings")
          .select("text, timestamp")
          .eq("id", "announcement")
          .maybeSingle();
        data = fallback.data;
      }
      if (!isDisposed) {
        renderAnnouncement(data);
      }
    } catch (err) {
      console.error("Error loading announcement:", err);
    }
  }

  loadMods();
  loadAnnouncement();

  const announcementChannel = supabase
    .channel("home-announcement")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "system_settings",
        filter: "id=eq.announcement",
      },
      (payload) => {
        if (payload.eventType === "DELETE") {
          renderAnnouncement(null);
        } else {
          renderAnnouncement(payload.new as { text?: string; timestamp?: number });
        }
      },
    )
    .subscribe();

  function updateFilterButtons() {
    const inactiveClass =
      "px-3.5 py-1.5 rounded text-xs sm:text-sm font-bold transition-colors text-zinc-400 hover:text-white";
    const activeClass =
      "px-3.5 py-1.5 rounded text-xs sm:text-sm font-bold transition-all bg-fw-gradient text-white";

    btnAll.className = currentFilter === "all" ? activeClass : inactiveClass;
    btnVerified.className = currentFilter === "verified" ? activeClass : inactiveClass;
    btnUnverified.className = currentFilter === "unverified" ? activeClass : inactiveClass;
    btnFavs.className = currentFilter === "favorites" ? activeClass : inactiveClass;
  }

  btnAll.addEventListener("click", () => {
    currentFilter = "all";
    updateFilterButtons();
    loadMods();
  });
  btnVerified.addEventListener("click", () => {
    currentFilter = "verified";
    updateFilterButtons();
    loadMods();
  });
  btnUnverified.addEventListener("click", () => {
    currentFilter = "unverified";
    updateFilterButtons();
    loadMods();
  });
  btnFavs.addEventListener("click", () => {
    currentFilter = "favorites";
    updateFilterButtons();
    loadMods();
  });

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    renderGrid();
  });

  sortSelect.addEventListener("change", () => {
    currentSort = sortSelect.value as SortType;
    renderGrid();
  });

  setCleanupCurrentPage(() => {
    isDisposed = true;
    supabase.removeChannel(announcementChannel);
  });
}
