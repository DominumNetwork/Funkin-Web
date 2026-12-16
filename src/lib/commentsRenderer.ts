import { supabase, supabasePublic } from "./supabase";
import { handleFirestoreError, OperationType } from "./ErrorHandler";
import { Comment, UserProfile } from "./types";
import { currentUser, showModal, showPrompt } from "../main";
import { formatDistanceToNow } from "date-fns";
import { filterText } from "./anticheat";
import defaultEmojis from "emojilib";
import { marked } from "marked";
import DOMPurify from "dompurify";

const ALL_EMOJIS = Object.keys(defaultEmojis);

export function escapeHtml(unsafe: string) {
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

let pickerInitialized = false;
let globalPickerContainer: HTMLElement | null = null;
let currentEmojiCallback: ((emoji: string) => void) | null = null;

const userCache = new Map<string, UserProfile>();

async function fetchUsersFromUids(uids: string[]): Promise<UserProfile[]> {
  const missing = uids.filter((uid) => !userCache.has(uid));

  if (missing.length > 0) {
    try {
      let { data, error } = await supabase
        .from("users")
        .select("*")
        .in("userId", missing);
      if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
        const fallback = await supabasePublic
          .from("users")
          .select("*")
          .in("userId", missing);
        data = fallback.data;
      }
      if (data) {
        data.forEach((u) => {
          userCache.set(u.userId, u as UserProfile);
        });
      }
    } catch (e) {}
  }

  return uids.map((uid) => userCache.get(uid)).filter(Boolean) as UserProfile[];
}

let reactionTooltipContainer: HTMLElement | null = null;
let currentTooltipTimer: any = null;

function initGlobalTooltip() {
  if (reactionTooltipContainer) return;

  reactionTooltipContainer = document.createElement("div");
  reactionTooltipContainer.className =
    "fixed z-[9999] hidden bg-(--fw-surface) border border-(--fw-border) shadow-xl rounded-lg p-2 text-xs text-white max-w-[200px]";

  document.body.appendChild(reactionTooltipContainer);

  reactionTooltipContainer.addEventListener("mouseenter", () => {
    if (currentTooltipTimer) clearTimeout(currentTooltipTimer);
  });
  reactionTooltipContainer.addEventListener("mouseleave", () => {
    reactionTooltipContainer?.classList.add("hidden");
  });
}

function showReactionModal(emoji: string, users: UserProfile[]) {
  const modalId = "reaction-modal";
  let modal = document.getElementById(modalId);
  if (!modal) {
    modal = document.createElement("div");
    modal.id = modalId;
    modal.className =
      "fixed inset-0 bg-black/80 flex items-center justify-center z-[10000] p-4";
    document.body.appendChild(modal);
  }

  const usersHtml = users
    .map(
      (u) => `
    <div class="flex items-center gap-3 p-2 hover:bg-(--fw-surface-2) rounded-lg">
      ${u.avatarUrl ? `<img src="${escapeHtml(u.avatarUrl)}" class="w-8 h-8 rounded-md object-cover">` : `<div class="w-8 h-8 rounded-md bg-(--fw-surface-2) border border-(--fw-border) flex items-center justify-center text-zinc-400"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg></div>`}
      <span class="font-bold text-white text-sm">${escapeHtml(u.username)}</span>
    </div>
  `,
    )
    .join("");

  modal.innerHTML = `
    <div class="bg-(--fw-surface) border border-(--fw-border) rounded-xl w-full max-w-sm overflow-hidden flex flex-col max-h-[80vh]">
      <div class="p-4 border-b border-(--fw-border) flex justify-between items-center bg-(--fw-header)">
        <h3 class="text-lg font-bold text-white flex items-center gap-2">Reactions ${emoji}</h3>
        <button id="btn-close-reaction-modal" class="text-zinc-400 hover:text-white transition-colors">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
      </div>
      <div class="p-2 overflow-y-auto custom-scrollbar flex-1">
        ${usersHtml}
      </div>
    </div>
  `;

  modal.classList.remove("hidden");

  modal
    .querySelector("#btn-close-reaction-modal")
    ?.addEventListener("click", () => {
      modal?.classList.add("hidden");
    });
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal?.classList.add("hidden");
  });
}

function handleTooltipShow(btn: HTMLElement, emoji: string, uids: string[]) {
  initGlobalTooltip();
  if (!reactionTooltipContainer) return;

  reactionTooltipContainer.innerHTML =
    '<div class="text-zinc-400">Loading...</div>';
  reactionTooltipContainer.classList.remove("hidden");

  const rect = btn.getBoundingClientRect();
  reactionTooltipContainer.style.top = `${rect.top - reactionTooltipContainer.offsetHeight - 8}px`;
  reactionTooltipContainer.style.left = `${rect.left + rect.width / 2 - reactionTooltipContainer.offsetWidth / 2}px`;

  fetchUsersFromUids(uids).then((profiles) => {
    if (profiles.length === 0) {
      if (reactionTooltipContainer)
        reactionTooltipContainer.innerHTML =
          '<div class="text-zinc-400">Unknown</div>';
      return;
    }

    const displayCount = 3;
    const toDisplay = profiles.slice(0, displayCount);
    let html = `
      <div class="font-bold flex flex-col gap-1 mb-2">
        ${toDisplay.map((u) => `<div class="line-clamp-1">${escapeHtml(u.username)}</div>`).join("")}
        ${profiles.length > displayCount ? `<div class="italic text-zinc-400 font-normal">and ${profiles.length - displayCount} more...</div>` : ""}
      </div>
    `;

    html += `<button id="btn-view-more-reactions" class="text-fw-accent hover:text-white w-full text-left text-[11px] font-bold">View More</button>`;

    if (reactionTooltipContainer) {
      reactionTooltipContainer.innerHTML = html;

      reactionTooltipContainer.style.top = `${rect.top - reactionTooltipContainer.offsetHeight - 8}px`;
      reactionTooltipContainer.style.left = `${rect.left + rect.width / 2 - reactionTooltipContainer.offsetWidth / 2}px`;

      reactionTooltipContainer
        .querySelector("#btn-view-more-reactions")
        ?.addEventListener("click", (e) => {
          e.stopPropagation();
          reactionTooltipContainer?.classList.add("hidden");
          showReactionModal(emoji, profiles);
        });
    }
  });
}

function initGlobalPicker() {
  if (pickerInitialized) return;
  pickerInitialized = true;

  globalPickerContainer = document.createElement("div");
  globalPickerContainer.className =
    "fixed z-[9999] hidden shadow-2xl rounded-xl overflow-hidden border border-(--fw-border) bg-(--fw-surface) flex flex-col w-[320px] max-h-[400px]";

  const header = document.createElement("div");
  header.className = "bg-(--fw-header) p-3 border-b border-(--fw-border)";
  header.innerHTML =
    '<input type="text" placeholder="Search emojis..." class="w-full bg-(--fw-well) border border-(--fw-border) text-white rounded px-3 py-1.5 text-sm focus-fw-accent transition-colors" />';

  const searchInput = header.querySelector("input") as HTMLInputElement;

  const emojiGrid = document.createElement("div");
  emojiGrid.className =
    "p-3 overflow-y-auto flex-1 custom-scrollbar grid grid-cols-8 gap-1 content-start";

  const renderEmojis = (filter = "") => {
    emojiGrid.innerHTML = "";
    const lowerFilter = filter.toLowerCase();

    let filtered = ALL_EMOJIS;
    if (lowerFilter) {
      filtered = ALL_EMOJIS.filter((emoji) => {
        const keywords =
          (defaultEmojis as Record<string, string[]>)[emoji] || [];
        return keywords.some((k) => k.toLowerCase().includes(lowerFilter));
      });
    }

    const displayEmojis = filter ? filtered : filtered.slice(0, 500);

    const fragment = document.createDocumentFragment();
    displayEmojis.forEach((emoji) => {
      const btn = document.createElement("button");
      btn.className =
        "hover:bg-(--fw-surface-2) p-1 rounded transition-transform hover:scale-125 select-none text-xl leading-none flex items-center justify-center h-8";
      btn.textContent = emoji;
      btn.onclick = () => {
        if (currentEmojiCallback) {
          currentEmojiCallback(emoji);
        }
        globalPickerContainer?.classList.add("hidden");
        searchInput.value = "";
        renderEmojis("");
      };
      fragment.appendChild(btn);
    });
    emojiGrid.appendChild(fragment);
  };

  renderEmojis();

  searchInput.addEventListener("input", (e) => {
    renderEmojis((e.target as HTMLInputElement).value);
  });

  globalPickerContainer.appendChild(header);
  globalPickerContainer.appendChild(emojiGrid);
  document.body.appendChild(globalPickerContainer);

  document.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (
      !globalPickerContainer?.contains(target) &&
      !target.closest(".btn-add-reaction")
    ) {
      globalPickerContainer?.classList.add("hidden");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      globalPickerContainer?.classList.add("hidden");
    }
  });
}

export function renderCommentsList(
  commentsContainer: HTMLElement,
  commentsCountHtml: HTMLElement | null,
  comments: Comment[],
  tableName: "mod_comments" | "general_comments",
  onReply: (commentId: string, username: string) => void,
  onMutated?: () => void,
) {
  const prevScroll = commentsContainer.scrollTop;
  commentsContainer.innerHTML = "";

  if (!comments || comments.length === 0) {
    if (commentsCountHtml) commentsCountHtml.textContent = "Comments";
    commentsContainer.innerHTML =
      '<div class="text-center text-zinc-500 py-8">No comments yet.</div>';
    return;
  }

  if (commentsCountHtml)
    commentsCountHtml.textContent = `Comments (${comments.length})`;

  const isAdmin = currentUser?.email === "dominumnetwork@gmail.com";

  const commentsMap = new Map<string, Comment>();
  comments.forEach((c) => {
    commentsMap.set(c.id, c);
  });

  comments.forEach((comment) => {
    const div = document.createElement("div");
    div.className =
      "bg-(--fw-surface) p-4 rounded-lg border border-(--fw-border) flex flex-col group relative";

    const isHoverable =
      "cursor-pointer hover:opacity-80 transition-opacity user-profile-trigger";

    const avatarHtml = comment.avatarUrl
      ? `<img src="${escapeHtml(comment.avatarUrl)}" alt="${escapeHtml(comment.username)}" class="w-8 h-8 rounded-md object-cover border border-(--fw-border) ${isHoverable}" data-uid="${comment.userId}"/>`
      : `<div class="w-8 h-8 rounded-md bg-(--fw-surface-2) border border-(--fw-border) flex items-center justify-center text-zinc-400 ${isHoverable}" data-uid="${comment.userId}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg></div>`;

    const date = comment.createdAt ? new Date(comment.createdAt) : null;
    const timeStr =
      date && !isNaN(date.getTime())
        ? formatDistanceToNow(date, { addSuffix: true })
        : "";

    const editedStr = comment.editedAt ? " (edited)" : "";
    const isOwner = currentUser && currentUser.uid === comment.userId;

    let actionsHtml = "";
    if (currentUser) {
      actionsHtml += `
        <button class="btn-reply-comment opacity-0 group-hover:opacity-100 text-xs font-semibold text-zinc-400 hover:text-white transition-opacity ml-auto" data-id="${comment.id}" data-username="${escapeHtml(comment.username)}">
          Reply
        </button>
      `;
    }
    if (isOwner) {
      actionsHtml += `
        <button class="btn-edit-comment opacity-0 group-hover:opacity-100 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-opacity ml-2.5" data-id="${comment.id}">
          Edit
        </button>
      `;
    }
    if (isAdmin || isOwner) {
      actionsHtml += `
        <button class="btn-del-comment opacity-0 group-hover:opacity-100 text-xs font-semibold text-rose-400 hover:text-rose-300 transition-opacity ml-2.5" data-id="${comment.id}">
          Delete
        </button>
      `;
    }

    let replyHtml = "";
    if (comment.replyToId && commentsMap.has(comment.replyToId)) {
      const parent = commentsMap.get(comment.replyToId)!;
      replyHtml = `
        <div class="bg-(--fw-well) border border-(--fw-border) px-3 py-1.5 my-2 rounded-md text-xs text-zinc-400">
          <span class="font-semibold text-zinc-300">Replying to ${escapeHtml(parent.username)}:</span>
          <span class="line-clamp-1 italic text-zinc-500">"${escapeHtml(parent.text)}"</span>
        </div>
      `;
    }

    let reactionsHtml = "";
    const reactions = comment.reactions || {};
    Object.keys(reactions).forEach((emoji) => {
      const users = reactions[emoji];
      if (users && users.length > 0) {
        const hasReacted = currentUser && users.includes(currentUser.uid);
        reactionsHtml += `
          <button class="btn-reaction flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs transition-colors border tabular-nums ${hasReacted ? "bg-violet-500/20 border-violet-500/50 text-fw-accent" : "bg-(--fw-header) border-(--fw-border) text-zinc-400 hover:bg-(--fw-surface-2) hover:text-white"}" data-id="${comment.id}" data-emoji="${emoji}" data-users="${escapeHtml(JSON.stringify(users))}">
            <span>${emoji}</span>
            <span class="font-semibold">${users.length}</span>
          </button>
        `;
      }
    });

    const addReactionHtml = currentUser
      ? `
      <div class="relative inline-block">
        <button class="btn-add-reaction opacity-0 group-hover:opacity-100 flex items-center justify-center w-6 h-6 rounded-md bg-(--fw-header) border border-(--fw-border) text-zinc-400 hover:text-white hover:bg-(--fw-surface-2) transition-all" title="Add Reaction" data-id="${comment.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>
    `
      : "";

    div.innerHTML = `
      <div class="flex items-start gap-3 w-full">
        ${avatarHtml}
        <div class="flex-1 w-full min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <p class="text-sm font-bold text-white leading-none ${isHoverable}" data-uid="${comment.userId}">${escapeHtml(comment.username)}</p>
            <span class="comment-role-placeholder text-[10px]" data-uid="${comment.userId}"></span>
            ${timeStr ? `<span class="text-xs text-zinc-500 tabular-nums">${timeStr}${editedStr}</span>` : ""}
            <div class="ml-auto flex items-center">
              ${actionsHtml}
            </div>
          </div>
          ${replyHtml}
          <p class="text-zinc-300 text-sm whitespace-pre-wrap mt-2 break-words leading-relaxed">${escapeHtml(comment.text)}</p>
          <div class="mt-3 flex flex-wrap gap-1.5 items-center">
            ${reactionsHtml}
            ${addReactionHtml}
          </div>
        </div>
      </div>
    `;
    commentsContainer.appendChild(div);
  });

  const uniqueUids = Array.from(
    new Set(
      Array.from(commentsContainer.querySelectorAll(".user-profile-trigger"))
        .map((el) => (el as HTMLElement).dataset.uid)
        .filter((uid): uid is string => Boolean(uid)),
    ),
  );

  if (uniqueUids.length > 0) {
    import("../main").then(async (main) => {
      try {
        const profiles = await fetchUsersFromUids(uniqueUids);
        profiles.forEach((uData) => {
          const uid = uData.userId;
          const placeholders = commentsContainer.querySelectorAll(
            `.comment-role-placeholder[data-uid="${uid}"]`,
          );
          if (uData.roles?.includes("owner")) {
            placeholders.forEach(
              (el) =>
                (el.innerHTML = `<span class="text-[10px] uppercase font-bold bg-violet-500/20 text-fw-accent border border-violet-500/40 px-1.5 py-0.5 rounded mr-1">Owner</span>`),
            );
          } else if (uData.displayRole) {
            const roleData = main.allRoles.find(
              (r) => r.id === uData.displayRole,
            );
            if (roleData) {
              placeholders.forEach(
                (el) =>
                  (el.innerHTML = `<span class="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded mr-1 border" style="background-color: ${escapeHtml(roleData.color)}33; color: ${escapeHtml(roleData.color)}; border-color: ${escapeHtml(roleData.color)}4D;">${escapeHtml(roleData.name)}</span>`),
              );
            } else {
              placeholders.forEach(
                (el) =>
                  (el.innerHTML = `<span class="text-[10px] uppercase font-bold bg-zinc-500/20 text-zinc-400 border border-zinc-500/30 px-1.5 py-0.5 rounded mr-1">Member</span>`),
              );
            }
          } else {
            placeholders.forEach(
              (el) =>
                (el.innerHTML = `<span class="text-[10px] uppercase font-bold bg-zinc-500/20 text-zinc-400 border border-zinc-500/30 px-1.5 py-0.5 rounded mr-1">Member</span>`),
            );
          }

          commentsContainer
            .querySelectorAll(`.user-profile-trigger[data-uid="${uid}"]`)
            .forEach((el) => {
              el.addEventListener("click", async () => {
                const rolesHtml = (uData.roles || [])
                  .map((rid: string) => {
                    if (rid === "owner")
                      return `<span class="text-xs uppercase font-bold bg-violet-500/20 text-fw-accent border border-violet-500/40 px-2 py-1 rounded inline-block mb-1">Owner</span>`;
                    const rInfo = main.allRoles.find((r) => r.id === rid);
                    if (!rInfo) return "";
                    return `<span class="text-xs uppercase font-bold px-2 py-1 rounded border inline-block mb-1" style="background-color: ${escapeHtml(rInfo.color)}33; color: ${escapeHtml(rInfo.color)}; border-color: ${escapeHtml(rInfo.color)}4D;">${escapeHtml(rInfo.name)}</span>`;
                  })
                  .join(" ");

                let connectionsHtml = "";
                if (
                  uData.connections &&
                  Array.isArray(uData.connections) &&
                  uData.connections.length > 0
                ) {
                  connectionsHtml = `
                      <div class="flex flex-wrap gap-2">
                          ${uData.connections
                            .map((connUrl: string) => {
                              let icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M4.715 6.542 3.343 7.914a3 3 0 1 0 4.243 4.243l1.828-1.829A3 3 0 0 0 8.586 5.5L8 6.086a1.002 1.002 0 0 0-.154.199 2 2 0 0 1 .861 3.337L6.88 11.45a2 2 0 1 1-2.83-2.83l.793-.792a4.018 4.018 0 0 1-.128-1.287z"/><path d="M6.586 4.672A3 3 0 0 0 7.414 9.5l.775-.776a2 2 0 0 1-.896-3.346L9.12 3.55a2 2 0 1 1 2.83 2.83l-.793.792c.112.42.155.855.128 1.287l1.372-1.372a3 3 0 1 0-4.243-4.243L6.586 4.672z"/></svg>`;

                              if (
                                connUrl.includes("discord.com") ||
                                connUrl.includes("discord.gg")
                              ) {
                                icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M13.545 2.907a13.227 13.227 0 0 0-3.257-1.011.05.05 0 0 0-.052.025c-.141.25-.297.577-.406.833a12.19 12.19 0 0 0-3.658 0 8.258 8.258 0 0 0-.412-.833.051.051 0 0 0-.052-.025c-1.125.194-2.22.534-3.257 1.011a.041.041 0 0 0-.021.018C.356 6.024-.213 9.047.066 12.032c.001.014.01.028.021.037a13.276 13.276 0 0 0 3.995 2.02.05.05 0 0 0 .056-.019c.308-.42.582-.863.818-1.329a.05.05 0 0 0-.01-.059.051.051 0 0 0-.018-.011 8.875 8.875 0 0 1-1.248-.595.05.05 0 0 1-.02-.066.051.051 0 0 1 .015-.019c.084-.063.168-.129.248-.195a.05.05 0 0 1 .051-.007c2.619 1.196 5.454 1.196 8.041 0a.052.052 0 0 1 .053.007c.08.066.164.132.248.195a.051.051 0 0 1-.004.085 8.254 8.254 0 0 1-1.249.594.05.05 0 0 0-.03.03.052.052 0 0 0 .003.041c.24.465.515.909.817 1.329a.05.05 0 0 0 .056.019 13.235 13.235 0 0 0 4.001-2.02.049.049 0 0 0 .021-.037c.334-3.451-.559-6.449-2.366-9.106a.034.034 0 0 0-.02-.019Zm-8.198 7.307c-.789 0-1.438-.724-1.438-1.612 0-.889.637-1.613 1.438-1.613.807 0 1.45.73 1.438 1.613 0 .888-.637 1.612-1.438 1.612Zm5.316 0c-.788 0-1.438-.724-1.438-1.612 0-.889.637-1.613 1.438-1.613.807 0 1.451.73 1.438 1.613 0 .888-.631 1.612-1.438 1.612Z"/></svg>`;
                              } else if (
                                connUrl.includes("youtube.com") ||
                                connUrl.includes("youtu.be")
                              ) {
                                icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M8.051 1.999h.089c.822.003 4.987.033 6.11.335a2.01 2.01 0 0 1 1.415 1.42c.101.38.172.883.22 1.402l.01.104.022.26.008.104c.065.914.073 1.77.074 1.957v.075c-.001.194-.01 1.052-.072 1.972l-.008.104-.022.261-.01.104c-.048.519-.119 1.023-.22 1.402a2.007 2.007 0 0 1-1.415 1.42c-1.16.312-5.569.334-6.18.335h-.142c-.309 0-1.587-.006-2.927-.052l-.17-.006-.087-.004-.171-.007-.171-.007c-1.11-.049-2.167-.128-2.654-.26a2.007 2.007 0 0 1-1.415-1.419c-.111-.417-.185-.986-.235-1.558L.09 9.82l-.008-.104A31.4 31.4 0 0 1 0 7.68v-.123c.002-.215.01-.958.064-1.778l.007-.103.003-.052.008-.104.022-.26.01-.104c.048-.519.119-1.023.22-1.402a2.007 2.007 0 0 1 1.415-1.42c1.16-.312 5.569-.334 6.18-.335h.142Z"/><path d="M5.525 10.53V5.56l5.05 2.485-5.05 2.484z" fill="#fff" opacity="0.3"/></svg>`;
                              } else if (connUrl.includes("twitch.tv")) {
                                icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M3.857 0 1 2.857v10.286h3.429V16l2.857-2.857H9.57L14.714 8V0H3.857zm9.714 7.429-2.285 2.285H9l-2 2v-2H4.429V1.143h9.142v6.286z"/><path d="M11.857 3.143h-1.143V6.57h1.143V3.143zm-3.143 0H7.571V6.57h1.143V3.143z"/></svg>`;
                              } else if (
                                connUrl.includes("twitter.com") ||
                                connUrl.includes("x.com")
                              ) {
                                icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M12.6.75h2.454l-5.36 6.142L16 15.25h-4.937l-3.867-5.07-4.425 5.07H.316l5.733-6.57L0 .75h5.063l3.495 4.633L12.601.75Zm-.86 13.028h1.36L4.323 2.145H2.865l8.875 11.633Z"/></svg>`;
                              } else if (connUrl.includes("github.com")) {
                                icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>`;
                              } else if (connUrl.includes("reddit.com")) {
                                icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M6.167 8a.831.831 0 0 0-.83.83c0 .459.37.84.83.831a.831.831 0 0 0 0-1.661zm1.843 3.647c.315 0 1.403-.038 1.976-.611a.232.232 0 0 0 0-.306.213.213 0 0 0-.306 0c-.353.363-1.126.487-1.67.487-.545 0-1.308-.124-1.671-.487a.213.213 0 0 0-.306 0 .213.213 0 0 0 0 .306c.564.563 1.652.61 1.977.61zm.992-2.807c0 .458.373.83.831.83.458 0 .83-.381.83-.83a.831.831 0 0 0-1.66 0z"/><path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zm-3.828-1.165c-.315 0-.602.124-.812.325-.801-.573-1.9-.945-3.121-.992l.534-2.501 1.738.372a.83.83 0 1 0 .832-.788l-1.905-.408a.211.211 0 0 0-.244.161l-.584 2.735c-1.22.047-2.32.419-3.121.992a1.17 1.17 0 0 0-1.623 1.165c0 .651.529 1.179 1.18 1.179.29 0 .553-.106.76-.282.029.213.048.431.048.643 0 2.457 2.825 4.549 6.208 4.549 3.382 0 6.208-2.092 6.208-4.549 0-.212.019-.43-.01-.643.207.176.47.282.76.282.651 0 1.179-.528 1.179-1.179 0-.642-.519-1.165-1.18-1.165z"/></svg>`;
                              }

                              let hostname = connUrl;
                              try {
                                hostname = new URL(connUrl).hostname;
                              } catch (e) {}
                              return `<a href="${escapeHtml(connUrl)}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2 bg-(--fw-well) hover:bg-(--fw-surface-2) px-3 py-1.5 rounded-md text-xs font-medium text-zinc-300 transition-colors border border-(--fw-border)"><span>${icon}</span><span class="truncate max-w-[150px]">${escapeHtml(hostname)}</span></a>`;
                            })
                            .join("")}
                      </div>
                  `;
                }

                const rawHtml = await marked.parse(
                  uData.aboutMe || "This user hasn't written anything yet.",
                );
                const safeAboutMe = DOMPurify.sanitize(rawHtml, {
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
                  ALLOWED_ATTR: [
                    "href",
                    "src",
                    "alt",
                    "title",
                    "class",
                    "target",
                  ],
                  ADD_ATTR: ["target"],
                  ADD_URI_SAFE_ATTR: ["src"],
                });

                const modalHtml = `
                  <div class="space-y-5 min-h-0">
                    <div class="flex items-center gap-4 border-b border-(--fw-border) pb-4">
                        ${uData.avatarUrl ? `<img src="${escapeHtml(uData.avatarUrl)}" class="w-16 h-16 rounded-lg object-cover border border-(--fw-border)">` : `<div class="w-16 h-16 rounded-lg bg-(--fw-well) flex items-center justify-center border border-(--fw-border) text-zinc-400"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg></div>`}
                        <div class="min-w-0">
                          <h3 class="text-xl font-black text-white truncate">${escapeHtml(uData.username)}</h3>
                          <p class="text-[11px] text-zinc-500 font-semibold uppercase tracking-wider mt-0.5">Joined ${uData.createdAt ? new Date(uData.createdAt).toLocaleDateString() : "Unknown"}</p>
                          <div class="flex flex-wrap gap-1.5 mt-2">
                              ${rolesHtml || "<span class='px-2 py-0.5 rounded bg-(--fw-surface-2) text-zinc-400 text-[10px] font-bold uppercase tracking-wider border border-[#342c61]'>Member</span>"}
                          </div>
                        </div>
                    </div>

                    <div class="space-y-2">
                        <h4 class="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">About Me</h4>
                        <div class="bg-(--fw-well) border border-(--fw-border) rounded-lg p-4 text-sm text-zinc-300 prose prose-invert prose-violet max-w-none prose-p:leading-relaxed">
                          ${safeAboutMe}
                        </div>
                    </div>

                    ${
                      connectionsHtml
                        ? `
                    <div class="space-y-2">
                        <h4 class="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Connections</h4>
                        ${connectionsHtml}
                    </div>
                    `
                        : ""
                    }
                  </div>
                `;
                main.showModal(
                  "User Profile",
                  modalHtml,
                  undefined,
                  undefined,
                  true,
                  "Close",
                  "max-w-lg",
                );
              });
            });
        });
      } catch (e) {}
    });
  }

  commentsContainer.querySelectorAll(".btn-del-comment").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const cid = (e.currentTarget as HTMLButtonElement).dataset.id;
      if (cid) {
        showModal(
          "Confirm Delete",
          "Are you sure you want to delete this comment?",
          async () => {
            try {
              const { error } = await supabase
                .from(tableName)
                .delete()
                .eq("id", cid);
              if (error) throw error;
              onMutated?.();
            } catch (err) {
              handleFirestoreError(
                err,
                OperationType.DELETE,
                `${tableName}/${cid}`,
              );
            }
          },
          () => {},
        );
      }
    });
  });

  commentsContainer.querySelectorAll(".btn-edit-comment").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const cid = (e.currentTarget as HTMLButtonElement).dataset.id;
      if (cid) {
        const comment = commentsMap.get(cid);
        if (comment) {
          showPrompt("Edit Comment", "Update your comment:", async (newText) => {
            if (newText && newText.trim() !== comment.text) {
              try {
                const { error } = await supabase
                  .from(tableName)
                  .update({
                    text: filterText(newText.trim()),
                    editedAt: new Date().toISOString(),
                  })
                  .eq("id", cid);
                if (error) throw error;
                onMutated?.();
              } catch (err) {
                handleFirestoreError(
                  err,
                  OperationType.UPDATE,
                  `${tableName}/${cid}`,
                );
              }
            }
          });
          const input = document.getElementById(
            "global-modal-input",
          ) as HTMLInputElement;
          if (input) input.value = comment.text;
        }
      }
    });
  });

  commentsContainer.querySelectorAll(".btn-reply-comment").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = e.currentTarget as HTMLButtonElement;
      const cid = target.dataset.id;
      const username = target.dataset.username;
      if (cid && username) {
        onReply(cid, username);
      }
    });
  });

  const handleReactionClick = async (cid: string, emoji: string) => {
    if (!currentUser) return;
    const comment = commentsMap.get(cid);
    if (!comment) return;

    const reactions = { ...(comment.reactions || {}) };
    const users = reactions[emoji] || [];

    let newUsers = [...users];
    if (newUsers.includes(currentUser.uid)) {
      newUsers = newUsers.filter((uid) => uid !== currentUser.uid);
    } else {
      newUsers.push(currentUser.uid);
    }

    if (newUsers.length === 0) {
      delete reactions[emoji];
    } else {
      reactions[emoji] = newUsers;
    }

    try {
      const { error } = await supabase
        .from(tableName)
        .update({ reactions })
        .eq("id", cid);
      if (error) throw error;
      onMutated?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${tableName}/${cid}`);
    }
  };

  commentsContainer.querySelectorAll(".btn-add-reaction").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = e.currentTarget as HTMLButtonElement;
      const cid = target.dataset.id;
      if (!cid) return;

      initGlobalPicker();
      if (globalPickerContainer) {
        globalPickerContainer.classList.remove("hidden");

        const rect = target.getBoundingClientRect();
        const pickerHeight = 400;
        const pickerWidth = 350;

        let top = rect.bottom + 8;
        let left = rect.left;

        if (top + pickerHeight > window.innerHeight) {
          top = Math.max(8, rect.top - pickerHeight - 8);
        }
        if (left + pickerWidth > window.innerWidth) {
          left = Math.max(8, window.innerWidth - pickerWidth - 16);
        }

        globalPickerContainer.style.top = `${top}px`;
        globalPickerContainer.style.left = `${left}px`;

        currentEmojiCallback = (emoji) => {
          handleReactionClick(cid, emoji);
        };
      }
    });
  });

  commentsContainer.querySelectorAll(".btn-reaction").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = e.currentTarget as HTMLButtonElement;
      handleReactionClick(target.dataset.id!, target.dataset.emoji!);
    });

    btn.addEventListener("mouseenter", (e) => {
      const target = e.currentTarget as HTMLButtonElement;
      const emoji = target.dataset.emoji!;
      let uids: string[] = [];
      try {
        const raw = target.dataset.users || "[]";
        const unescaped = raw.replace(/&quot;/g, '"');
        uids = JSON.parse(unescaped);
      } catch (err) {
        console.error("Failed to parse users", err);
      }

      if (currentTooltipTimer) clearTimeout(currentTooltipTimer);
      currentTooltipTimer = setTimeout(() => {
        handleTooltipShow(target, emoji, uids);
      }, 300);
    });

    btn.addEventListener("mouseleave", () => {
      if (currentTooltipTimer) clearTimeout(currentTooltipTimer);
      currentTooltipTimer = setTimeout(() => {
        reactionTooltipContainer?.classList.add("hidden");
      }, 100);
    });
  });

  commentsContainer.scrollTop = prevScroll;
}