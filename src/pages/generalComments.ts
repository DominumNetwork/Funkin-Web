import { supabase, supabasePublic } from "../lib/supabase";
import { handleFirestoreError, OperationType } from "../lib/ErrorHandler";
import { Comment } from "../lib/types";
import {
  currentUser,
  currentProfile,
  openAuthModal,
  showModal,
  setCleanupCurrentPage,
} from "../main";
import { filterText } from "../lib/anticheat";
import { renderCommentsList } from "../lib/commentsRenderer";

export function renderGeneralComments(container: HTMLElement) {
  let activeChannel: ReturnType<typeof supabase.channel> | null = null;
  let currentReplyToId: string | null = null;
  let isDisposed = false;

  const authSectionHtml = currentUser
    ? `
    <form id="comment-form" class="mt-4 pt-3 border-t border-(--fw-border) flex flex-col gap-2.5">
      <div id="reply-preview-container" class="hidden bg-(--fw-surface-2) border border-[#342c61] p-2.5 rounded-md text-xs flex justify-between items-center text-zinc-300">
        <span>Replying to <span id="reply-preview-username" class="font-bold text-white"></span></span>
        <button type="button" id="btn-cancel-reply" class="text-zinc-400 hover:text-white transition-colors" aria-label="Cancel reply">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
      </div>
      <div class="flex flex-col sm:flex-row gap-2.5">
        <textarea id="comment-text" placeholder="Start a discussion..." class="flex-1 bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3.5 py-2.5 text-sm text-white resize-none h-20 sm:h-auto" maxlength="2000" required></textarea>
        <button id="submit-comment" type="submit" class="bg-fw-gradient text-white font-bold py-2.5 px-6 rounded-md text-sm transition-all whitespace-nowrap disabled:opacity-50">
          Post
        </button>
      </div>
    </form>
  `
    : `
    <div class="mt-4 bg-(--fw-well) border border-(--fw-border) rounded-md p-5 text-center">
      <p class="text-sm text-zinc-400 mb-3">Log in to join the community chat</p>
      <button id="btn-login-comment" class="bg-fw-gradient text-white text-sm font-bold px-5 py-2 rounded-md transition-all">Log In</button>
    </div>
  `;

  container.innerHTML = `
    <div class="max-w-4xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 flex flex-col">
      <div class="pb-5 mb-5 border-b border-(--fw-border)">
        <h1 class="font-display text-3xl font-extrabold text-white uppercase tracking-tight">Community Chat</h1>
        <p class="text-sm text-zinc-400 mt-1">Discuss mods, charts, ports, and general Friday Night Funkin' topics.</p>
      </div>

      <div class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-4 sm:p-5 flex-1 flex flex-col min-h-[520px] max-h-[72vh]">
        <div id="general-comments-container" class="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
          <div class="text-center text-zinc-500 py-8 text-sm">Loading comments...</div>
        </div>
        ${authSectionHtml}
      </div>
    </div>
  `;

  const commentsContainer = document.getElementById("general-comments-container")!;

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
        .from("general_comments")
        .select("*")
        .order("createdAt", { ascending: false });

      if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
        const fallback = await supabasePublic
          .from("general_comments")
          .select("*")
          .order("createdAt", { ascending: false });
        data = fallback.data;
        error = fallback.error;
      }

      if (isDisposed) return;
      if (error) throw error;

      renderCommentsList(
        commentsContainer,
        null,
        (data || []) as Comment[],
        "general_comments",
        onReply,
        loadComments,
      );
    } catch (error) {
      if (isDisposed) return;
      try {
        handleFirestoreError(error, OperationType.LIST, "general_comments");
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

      if (!currentUser || !currentProfile || !originalText) return;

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
        const { error } = await supabase.from("general_comments").insert({
          id: crypto.randomUUID(),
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
          handleFirestoreError(err, OperationType.CREATE, "general_comments");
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
    .channel("general-comments-live")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "general_comments" },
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
