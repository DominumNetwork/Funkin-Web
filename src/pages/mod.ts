import { supabase, supabasePublic } from "../lib/supabase";
import { handleFirestoreError, OperationType } from "../lib/ErrorHandler";
import { Mod, Comment } from "../lib/types";
import { createModCardElement, escapeHtml, formatCompactCount } from "../lib/ui";
import {
  currentUser,
  currentProfile,
  openAuthModal,
  showModal,
  setCleanupCurrentPage,
} from "../main";
import { filterText } from "../lib/anticheat";
import { renderCommentsList } from "../lib/commentsRenderer";
import { marked } from "marked";
import DOMPurify from "dompurify";

export function renderMod(container: HTMLElement, id: string) {
  let activeChannel: ReturnType<typeof supabase.channel> | null = null;
  let currentReplyToId: string | null = null;
  let isDisposed = false;

  container.innerHTML = `<div class="flex-1 flex justify-center items-center py-24"><div class="animate-spin rounded-full h-8 w-8 border-2 border-(--fw-border) border-t-violet-500"></div></div>`;

  async function fetchMod() {
    try {
      let { data, error } = await supabase
        .from("mods")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
        const fallback = await supabasePublic
          .from("mods")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        data = fallback.data;
        error = fallback.error;
      }

      if (isDisposed) return;
      if (error) throw error;

      if (data) {
        renderModContent(container, data as Mod, id);
      } else {
        container.innerHTML =
          '<div class="flex-1 flex justify-center items-center py-24 text-lg text-zinc-400">Mod not found.</div>';
      }
    } catch (err) {
      if (isDisposed) return;
      try {
        handleFirestoreError(err, OperationType.GET, `mods/${id}`);
      } catch (e) {
        console.error(e);
      }
    }
  }

  fetchMod();

  function renderModContent(container: HTMLElement, mod: Mod, modId: string) {
    if (mod.backgroundImageUrl) {
      const safeBg = mod.backgroundImageUrl.replace(/"/g, '\\"');
      document.body.style.backgroundImage = `url("${safeBg}")`;
      document.body.style.backgroundSize = "cover";
      document.body.style.backgroundPosition = "center";
      document.body.style.backgroundAttachment = "fixed";
    }

    const screenshots = mod.screenshots || [];
    const screenshotsHtml =
      screenshots.length > 0
        ? `
      <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6">
        <div class="flex items-center justify-between border-b border-(--fw-border) pb-3 mb-4">
          <h2 class="text-lg font-bold text-white">Screenshots</h2>
          <span class="text-xs text-zinc-500 font-mono tabular-nums">${screenshots.length} images</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          ${screenshots
            .map(
              (img, i) => `
            <button type="button" data-screenshot-idx="${i}" class="screenshot-zoom-btn group block bg-(--fw-well) rounded-md overflow-hidden aspect-video border border-(--fw-border) hover-border-fw-accent transition-colors focus:outline-none">
              <img src="${escapeHtml(img)}" alt="Screenshot ${i + 1}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
            </button>
          `,
            )
            .join("")}
        </div>
      </section>
    `
        : "";

    const authSectionHtml = currentUser
      ? `
      <form id="comment-form" class="mt-auto flex flex-col pt-3 border-t border-(--fw-border)">
        <div id="reply-preview-container" class="hidden bg-(--fw-surface-2) border border-[#342c61] p-2.5 mb-2.5 rounded-md text-xs flex justify-between items-center text-zinc-300">
           <span>Replying to <span id="reply-preview-username" class="font-bold text-white"></span></span>
           <button type="button" id="btn-cancel-reply" class="text-zinc-400 hover:text-white transition-colors" aria-label="Cancel reply">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
           </button>
        </div>
        <textarea id="comment-text" placeholder="Leave a comment..." class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none resize-none h-20 mb-2.5" maxlength="2000" required></textarea>
        <button id="submit-comment" type="submit" class="w-full bg-fw-gradient text-white font-bold py-2 rounded-md text-sm transition-all disabled:opacity-50">
          Post Comment
        </button>
      </form>
    `
      : `
      <div class="mt-auto bg-(--fw-well) border border-(--fw-border) rounded-md p-4 text-center">
        <p class="text-sm text-zinc-400 mb-3">Log in to leave a comment</p>
        <button id="btn-login-comment" class="bg-fw-gradient text-white text-sm font-bold px-4 py-2 rounded-md transition-all">Log In</button>
      </div>
    `;

    const rawHtml = marked.parse(mod.description || "") as string;
    const descriptionHtml = DOMPurify.sanitize(rawHtml, {
      ALLOWED_TAGS: [
        "p",
        "br",
        "strong",
        "em",
        "ul",
        "ol",
        "li",
        "code",
        "pre",
        "blockquote",
        "a",
        "img",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
      ],
      ALLOWED_ATTR: ["href", "src", "alt", "title", "class", "target"],
      ADD_ATTR: ["target"],
      ADD_URI_SAFE_ATTR: ["src"],
    });

    const hasGame = !!(mod.embedUrl || mod.htmlCode);
    const gameFrameHtml = hasGame
      ? `
      <div class="w-full aspect-video bg-black rounded-lg overflow-hidden border border-(--fw-border) mb-4">
        <iframe id="game-frame" class="w-full h-full border-none" allow="fullscreen; gamepad; autoplay"></iframe>
      </div>
    `
      : `
      <div class="w-full bg-(--fw-surface) border border-(--fw-border) rounded-lg p-8 text-center mb-4">
        <p class="text-sm text-zinc-400">This release is download-only and does not include a browser embed.</p>
      </div>
    `;

    const currentUid = currentUser?.uid;
    const isFavorited = currentUid
      ? (mod.favoritedBy || []).includes(currentUid)
      : false;
    const isLiked = currentUid
      ? (mod.likedBy || []).includes(currentUid)
      : false;
    const isDisliked = currentUid
      ? (mod.dislikedBy || []).includes(currentUid)
      : false;

    const downloadControl =
      mod.downloadUrl && mod.downloadUrl === "#HTML_DOWNLOAD" && mod.htmlCode
        ? `
          <button id="btn-download-html" class="flex items-center gap-1.5 bg-fw-gradient text-white px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-all">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
            Download
          </button>
        `
        : mod.downloadUrl
          ? `
          <a href="${escapeHtml(mod.downloadUrl)}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-1.5 bg-fw-gradient text-white px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-all">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
            Download
          </a>
        `
          : "";

    const wrapperClass = mod.backgroundImageUrl
      ? "flex-1 w-full bg-(--fw-bg)/90"
      : "flex-1 w-full";

    container.innerHTML = `
      <div class="${wrapperClass}">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-(--fw-border) pb-4">
            <div class="min-w-0">
              <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white mb-2 transition-colors">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                Back to Mods
              </a>
              <div class="flex flex-wrap items-center gap-2.5">
                <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-white uppercase tracking-tight">
                  ${escapeHtml(mod.title)}
                </h1>
                ${
                  mod.verified !== false
                    ? `<span class="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">Verified</span>`
                    : `<span class="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30">Unverified</span>`
                }
              </div>
              <p class="text-sm text-zinc-400 mt-1">
                Uploaded by <span class="text-fw-accent font-semibold">${escapeHtml(mod.uploaderName || "Unknown")}</span>
              </p>
            </div>
          </div>

          <section>
            ${gameFrameHtml}

            <div class="bg-(--fw-surface) border border-(--fw-border) rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2.5">
                <button id="btn-favorite" class="flex items-center gap-1.5 px-3 py-1.5 rounded-md border ${
                  isFavorited
                    ? "border-amber-500 bg-amber-500/20 text-amber-300"
                    : "border-[#342c61] bg-(--fw-surface-2) hover:border-amber-500/50 text-zinc-300 hover:text-amber-300"
                } transition-colors text-xs sm:text-sm font-bold tabular-nums">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="${isFavorited ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                  <span>Favorite</span>
                  <span id="favorite-count">${mod.favorites || 0}</span>
                </button>

                <div class="flex items-center rounded-md border border-[#342c61] bg-(--fw-surface-2) overflow-hidden tabular-nums">
                  <button id="btn-like" class="flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold ${isLiked ? "text-emerald-400 bg-(--fw-border)" : "text-zinc-300"}">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
                    <span id="like-count">${mod.likes || 0}</span>
                  </button>
                  <div class="w-px h-5 bg-[#342c61]"></div>
                  <button id="btn-dislike" class="flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold ${isDisliked ? "text-rose-400 bg-(--fw-border)" : "text-zinc-300"}">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/></svg>
                    <span id="dislike-count">${mod.dislikes || 0}</span>
                  </button>
                </div>

                <div class="flex items-center gap-1.5 text-zinc-400 text-xs sm:text-sm font-semibold px-2.5 py-1.5 tabular-nums">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" class="text-fw-accent"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                  <span id="play-count">${formatCompactCount(mod.plays || 0)}</span> Plays
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                ${downloadControl}
                ${
                  hasGame
                    ? `
                  <button id="btn-fullscreen" class="flex items-center gap-1.5 bg-(--fw-surface-2) hover:bg-(--fw-border) text-white px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-colors border border-[#342c61]">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
                    Fullscreen
                  </button>
                  <button id="btn-cloak" class="flex items-center gap-1.5 bg-(--fw-surface-2) hover:bg-(--fw-border) text-white px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-colors border border-[#342c61]" title="Open in about:blank (Cloak)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
                    Cloak
                  </button>
                `
                    : ""
                }
              </div>
            </div>
          </section>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div class="lg:col-span-8 space-y-6">
              <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6">
                <h2 class="text-lg font-bold text-white border-b border-(--fw-border) pb-3 mb-4">About This Mod</h2>
                <div class="prose prose-invert prose-violet prose-sm sm:prose-base max-w-none">
                  ${descriptionHtml || '<p class="text-zinc-500">No description provided.</p>'}
                </div>
              </section>

              ${screenshotsHtml}

              <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 flex flex-col h-[600px]">
                <h2 class="text-lg font-bold text-white border-b border-(--fw-border) pb-3 mb-4 flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-fw-accent"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>
                  <span id="comments-count">Comments</span>
                </h2>

                <div id="comments-container" class="flex-1 overflow-y-auto pr-2 space-y-3 mb-4 custom-scrollbar">
                  <div class="text-center text-zinc-500 py-8 text-sm">Loading comments...</div>
                </div>

                ${authSectionHtml}
              </section>
            </div>

            <aside class="lg:col-span-4 space-y-6">
              <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 space-y-4">
                <div class="flex items-center gap-3.5">
                  <div class="w-16 h-16 rounded-md bg-(--fw-well) border border-(--fw-border) overflow-hidden shrink-0">
                    ${
                      mod.coverImageUrl
                        ? `<img src="${escapeHtml(mod.coverImageUrl)}" alt="${escapeHtml(mod.title)}" class="w-full h-full object-cover" />`
                        : `<img src="/assets/logo.png" alt="Funkin' Web" class="w-full h-full object-contain p-2 bg-(--fw-well)" />`
                    }
                  </div>
                  <div class="min-w-0">
                    <div class="text-xs text-zinc-500 uppercase tracking-wider font-bold">Creator</div>
                    <div class="text-sm font-bold text-white truncate">${escapeHtml(mod.uploaderName || "Unknown")}</div>
                    <div class="text-xs text-zinc-400 mt-0.5">${mod.verified !== false ? "Verified release" : "Pending verification"}</div>
                  </div>
                </div>

                <div class="border-t border-(--fw-border) pt-3.5">
                  <div class="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Default Controls</div>
                  <div class="bg-(--fw-well) border border-(--fw-border) rounded-md p-3 text-xs font-mono text-zinc-300 space-y-1.5">
                    <div class="flex justify-between"><span class="text-zinc-500">Hit Notes</span><span>Arrows / WASD / DFJK</span></div>
                    <div class="flex justify-between"><span class="text-zinc-500">Select / Pause</span><span>Enter / Esc</span></div>
                    <div class="flex justify-between"><span class="text-zinc-500">Volume</span><span>+ / - / 0</span></div>
                  </div>
                </div>
              </section>

              <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5">
                <div class="flex items-center justify-between border-b border-(--fw-border) pb-3 mb-4">
                  <h2 class="text-base font-bold text-white">Related Mods</h2>
                  <a href="#/" class="text-xs font-bold text-fw-accent hover:text-white transition-colors">All &rarr;</a>
                </div>
                <div id="related-mods-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  <div class="text-xs text-zinc-500 py-4 text-center">Loading related mods...</div>
                </div>
              </section>
            </aside>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll(".screenshot-zoom-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number((btn as HTMLElement).dataset.screenshotIdx || 0);
        const src = screenshots[idx];
        if (!src) return;
        showModal(
          `${mod.title} — Screenshot ${idx + 1}`,
          `<img src="${escapeHtml(src)}" alt="Screenshot ${idx + 1}" class="w-full max-h-[70vh] object-contain rounded border border-(--fw-border) bg-black" />`,
          undefined,
          undefined,
          true,
          "Close",
          "max-w-4xl",
        );
      });
    });

    const gameFrame = document.getElementById("game-frame") as HTMLIFrameElement;
    if (gameFrame) {
      if (mod.htmlCode) {
        const blob = new Blob([mod.htmlCode], { type: "text/html" });
        gameFrame.src = URL.createObjectURL(blob);
      } else if (mod.embedUrl) {
        gameFrame.src = mod.embedUrl;
      }
    }

    const btnDownloadHtml = container.querySelector("#btn-download-html");
    if (btnDownloadHtml && mod.htmlCode) {
      btnDownloadHtml.addEventListener("click", () => {
        const blob = new Blob([mod.htmlCode as string], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${mod.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.html`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      });
    }

    document.getElementById("btn-fullscreen")?.addEventListener("click", () => {
      if (gameFrame && gameFrame.requestFullscreen) {
        gameFrame.requestFullscreen();
      }
    });

    document.getElementById("btn-cloak")?.addEventListener("click", () => {
      if (mod.embedUrl || mod.htmlCode) {
        const win = window.open("about:blank", "_blank");
        if (win) {
          win.document.body.style.margin = "0";
          win.document.body.style.height = "100vh";
          const iframe = win.document.createElement("iframe");
          iframe.style.border = "none";
          iframe.style.width = "100%";
          iframe.style.height = "100%";
          iframe.style.margin = "0";
          if (mod.htmlCode) {
            const blob = new Blob([mod.htmlCode], { type: "text/html" });
            iframe.src = URL.createObjectURL(blob);
          } else if (mod.embedUrl) {
            iframe.src = mod.embedUrl;
          }
          win.document.body.appendChild(iframe);
        }
      }
    });

    if (hasGame) {
      const playKey = `played_${modId}`;
      if (!localStorage.getItem(playKey)) {
        supabase.rpc("increment_mod_plays", { mod_id: modId }).then(({ error }) => {
          if (!error) {
            localStorage.setItem(playKey, "1");
          }
        });
      }
    }

    async function loadRelatedMods() {
      const relatedGrid = document.getElementById("related-mods-grid");
      if (!relatedGrid) return;
      try {
        let { data, error } = await supabase
          .from("mods")
          .select(
            "id, title, uploaderId, uploaderName, coverImageUrl, verified, likes, dislikes, favorites, plays, favoritedBy, likedBy, dislikedBy, createdAt",
          )
          .neq("id", modId)
          .neq("verified", false)
          .order("createdAt", { ascending: false })
          .limit(15);

        if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
          const fallback = await supabasePublic
            .from("mods")
            .select(
              "id, title, uploaderId, uploaderName, coverImageUrl, verified, likes, dislikes, favorites, plays, favoritedBy, likedBy, dislikedBy, createdAt",
            )
            .neq("id", modId)
            .neq("verified", false)
            .order("createdAt", { ascending: false })
            .limit(15);
          data = fallback.data;
          error = fallback.error;
        }

        if (isDisposed) return;
        if (error) throw error;

        const candidates = (data || []) as Mod[];
        candidates.sort((a, b) => {
          const aSame = a.uploaderId === mod.uploaderId ? 1 : 0;
          const bSame = b.uploaderId === mod.uploaderId ? 1 : 0;
          if (aSame !== bSame) return bSame - aSame;
          return (b.plays || 0) - (a.plays || 0);
        });

        const topRelated = candidates.slice(0, 4);
        relatedGrid.innerHTML = "";
        if (topRelated.length === 0) {
          relatedGrid.innerHTML = `<div class="text-xs text-zinc-500 py-4 text-center">No related mods yet.</div>`;
          return;
        }
        topRelated.forEach((rel) => {
          relatedGrid.appendChild(createModCardElement(rel));
        });
      } catch {
        if (!isDisposed && relatedGrid) {
          relatedGrid.innerHTML = `<div class="text-xs text-zinc-500 py-4 text-center">Related mods unavailable.</div>`;
        }
      }
    }
    loadRelatedMods();

    document.getElementById("btn-favorite")?.addEventListener("click", async () => {
      if (!currentUser) return openAuthModal();

      const btn = document.getElementById("btn-favorite") as HTMLButtonElement;
      const uid = currentUser.uid;
      const isCurrentlyFavorited = (mod.favoritedBy || []).includes(uid);

      const nextFavoritedBy = isCurrentlyFavorited
        ? (mod.favoritedBy || []).filter((userId) => userId !== uid)
        : Array.from(new Set([...(mod.favoritedBy || []), uid]));
      const newCount = nextFavoritedBy.length;

      document.getElementById("favorite-count")!.innerText = newCount.toString();
      btn.querySelector("svg")!.setAttribute("fill", !isCurrentlyFavorited ? "currentColor" : "none");

      mod.favoritedBy = nextFavoritedBy;
      mod.favorites = newCount;

      if (!isCurrentlyFavorited) {
        btn.className =
          "flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-500 bg-amber-500/20 text-amber-300 transition-colors text-xs sm:text-sm font-bold tabular-nums";
      } else {
        btn.className =
          "flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#342c61] bg-(--fw-surface-2) hover:border-amber-500/50 text-zinc-300 hover:text-amber-300 transition-colors text-xs sm:text-sm font-bold tabular-nums";
      }

      const now = new Date().toISOString();
      const existingFavMods = currentProfile?.favoritedMods || [];
      const nextUserFavs = isCurrentlyFavorited
        ? existingFavMods.filter((mId) => mId !== modId)
        : Array.from(new Set([...existingFavMods, modId]));
      if (currentProfile) {
        currentProfile.favoritedMods = nextUserFavs;
      }

      try {
        const { error: modErr } = await supabase
          .from("mods")
          .update({
            favorites: newCount,
            favoritedBy: nextFavoritedBy,
            updatedAt: now,
          })
          .eq("id", modId);
        if (modErr) throw modErr;

        const { error: userErr } = await supabase
          .from("users")
          .update({
            favoritedMods: nextUserFavs,
            updatedAt: now,
          })
          .eq("userId", uid);
        if (userErr) throw userErr;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `mods/${modId}`);
      }
    });

    document.getElementById("btn-like")?.addEventListener("click", async () => {
      if (!currentUser) return openAuthModal();

      const btnLike = document.getElementById("btn-like") as HTMLButtonElement;
      const btnDislike = document.getElementById("btn-dislike") as HTMLButtonElement;
      const uid = currentUser.uid;
      const wasLiked = (mod.likedBy || []).includes(uid);
      const wasDisliked = (mod.dislikedBy || []).includes(uid);

      if (wasLiked) {
        mod.likedBy = (mod.likedBy || []).filter((userId) => userId !== uid);
        mod.likes = mod.likedBy.length;
        document.getElementById("like-count")!.innerText = mod.likes.toString();
        btnLike.className =
          "flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold text-zinc-300";
      } else {
        mod.likedBy = Array.from(new Set([...(mod.likedBy || []), uid]));
        mod.likes = mod.likedBy.length;
        if (wasDisliked) {
          mod.dislikedBy = (mod.dislikedBy || []).filter((userId) => userId !== uid);
          mod.dislikes = mod.dislikedBy.length;
          document.getElementById("dislike-count")!.innerText = mod.dislikes.toString();
          btnDislike.className =
            "flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold text-zinc-300";
        }
        document.getElementById("like-count")!.innerText = mod.likes.toString();
        btnLike.className =
          "flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold text-emerald-400 bg-(--fw-border)";
      }

      const { error } = await supabase
        .from("mods")
        .update({
          likes: mod.likes || 0,
          likedBy: mod.likedBy || [],
          dislikes: mod.dislikes || 0,
          dislikedBy: mod.dislikedBy || [],
          updatedAt: new Date().toISOString(),
        })
        .eq("id", modId);

      if (error) {
        console.error("Failed to update likes:", error);
      }
    });

    document.getElementById("btn-dislike")?.addEventListener("click", async () => {
      if (!currentUser) return openAuthModal();

      const btnLike = document.getElementById("btn-like") as HTMLButtonElement;
      const btnDislike = document.getElementById("btn-dislike") as HTMLButtonElement;
      const uid = currentUser.uid;
      const wasLiked = (mod.likedBy || []).includes(uid);
      const wasDisliked = (mod.dislikedBy || []).includes(uid);

      if (wasDisliked) {
        mod.dislikedBy = (mod.dislikedBy || []).filter((userId) => userId !== uid);
        mod.dislikes = mod.dislikedBy.length;
        document.getElementById("dislike-count")!.innerText = mod.dislikes.toString();
        btnDislike.className =
          "flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold text-zinc-300";
      } else {
        mod.dislikedBy = Array.from(new Set([...(mod.dislikedBy || []), uid]));
        mod.dislikes = mod.dislikedBy.length;
        if (wasLiked) {
          mod.likedBy = (mod.likedBy || []).filter((userId) => userId !== uid);
          mod.likes = mod.likedBy.length;
          document.getElementById("like-count")!.innerText = mod.likes.toString();
          btnLike.className =
            "flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold text-zinc-300";
        }
        document.getElementById("dislike-count")!.innerText = mod.dislikes.toString();
        btnDislike.className =
          "flex items-center gap-1.5 px-3 py-1.5 hover:bg-(--fw-border) transition-colors text-xs sm:text-sm font-bold text-rose-400 bg-(--fw-border)";
      }

      const { error } = await supabase
        .from("mods")
        .update({
          likes: mod.likes || 0,
          likedBy: mod.likedBy || [],
          dislikes: mod.dislikes || 0,
          dislikedBy: mod.dislikedBy || [],
          updatedAt: new Date().toISOString(),
        })
        .eq("id", modId);

      if (error) {
        console.error("Failed to update dislikes:", error);
      }
    });

    const commentsContainer = document.getElementById("comments-container")!;
    const commentsCountHtml = document.getElementById("comments-count");

    const onReply = (cid: string, username: string) => {
      currentReplyToId = cid;
      const preview = document.getElementById("reply-preview-container");
      const previewUser = document.getElementById("reply-preview-username");
      if (preview && previewUser) {
        previewUser.textContent = username;
        preview.classList.remove("hidden");
        const commentText = document.getElementById("comment-text") as HTMLTextAreaElement;
        if (commentText) commentText.focus();
      }
    };

    async function loadComments() {
      try {
        let { data, error } = await supabase
          .from("mod_comments")
          .select("*")
          .eq("modId", id)
          .order("createdAt", { ascending: false });

        if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
          const fallback = await supabasePublic
            .from("mod_comments")
            .select("*")
            .eq("modId", id)
            .order("createdAt", { ascending: false });
          data = fallback.data;
          error = fallback.error;
        }

        if (isDisposed) return;
        if (error) throw error;

        renderCommentsList(
          commentsContainer,
          commentsCountHtml,
          (data || []) as Comment[],
          "mod_comments",
          onReply,
          loadComments,
        );
      } catch (error) {
        if (isDisposed) return;
        try {
          handleFirestoreError(error, OperationType.LIST, `mod_comments/${id}`);
        } catch (e) {
          console.error(e);
        }
      }
    }

    const commentForm = document.getElementById("comment-form");
    if (commentForm) {
      commentForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const input = document.getElementById("comment-text") as HTMLTextAreaElement;
        const submitBtn = document.getElementById("submit-comment") as HTMLButtonElement;
        const originalText = input.value.trim();

        if (!currentUser || !currentProfile || !modId || !originalText) return;

        const isVerified = currentUser.emailVerified || currentProfile.emailVerified;
        if (!isVerified) {
          try {
            await currentUser.reload();
            if (currentUser.emailVerified) {
              await currentUser.getIdToken(true);
            }
          } catch {}
        }

        const text = filterText(originalText);

        submitBtn.disabled = true;
        try {
          const { error } = await supabase.from("mod_comments").insert({
            id: crypto.randomUUID(),
            modId: modId,
            userId: currentUser.uid,
            username: currentProfile.username,
            avatarUrl: currentProfile.avatarUrl,
            text: text,
            createdAt: new Date().toISOString(),
            replyToId: currentReplyToId || null,
            reactions: {},
          });
          if (error) throw error;

          input.value = "";
          currentReplyToId = null;
          document.getElementById("reply-preview-container")?.classList.add("hidden");
          await loadComments();
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.CREATE, `mod_comments/${modId}`);
          } catch (e) {
            console.error(e);
            showModal(
              "Error",
              "Failed to post comment. Ensure you are verified, not timed out, or banned. (Check your email for a verification link if you just signed up).",
            );
          }
        } finally {
          submitBtn.disabled = false;
        }
      });

      document.getElementById("btn-cancel-reply")?.addEventListener("click", () => {
        currentReplyToId = null;
        document.getElementById("reply-preview-container")?.classList.add("hidden");
        const commentText = document.getElementById("comment-text") as HTMLTextAreaElement;
        if (commentText) commentText.focus();
      });
    }

    document.getElementById("btn-login-comment")?.addEventListener("click", openAuthModal);

    loadComments();

    activeChannel = supabase
      .channel(`mod-comments-${id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "mod_comments",
          filter: `modId=eq.${id}`,
        },
        () => {
          loadComments();
        },
      )
      .subscribe();

    setCleanupCurrentPage(() => {
      isDisposed = true;
      if (activeChannel) supabase.removeChannel(activeChannel);
    });
  }
}
