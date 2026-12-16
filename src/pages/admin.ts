import { supabase } from "../lib/supabase";
import {
  currentUser,
  currentProfile,
  hasPermission,
  showModal,
  showPrompt,
  allRoles,
} from "../main";
import { handleFirestoreError, OperationType } from "../lib/ErrorHandler";
import { escapeHtml } from "../lib/ui";

const AVAILABLE_PERMS = [
  { id: "admin", name: "Administrator" },
  { id: "warn_users", name: "Warn Users" },
  { id: "timeout_users", name: "Timeout Users" },
  { id: "ban_users", name: "Ban / Terminate Users" },
  { id: "verify_mods", name: "Verify Mods" },
  { id: "auto_verify", name: "Auto-verify Own Mods" },
  { id: "edit_mods", name: "Edit Mods" },
  { id: "delete_mods", name: "Delete Mods" },
  { id: "manage_roles", name: "Manage Roles" },
  { id: "verify_users", name: "Verify Users" },
  { id: "manage_contacts", name: "Manage Contacts" },
];

type AdminTab = "users" | "mods" | "contacts" | "roles" | "announcement";

export function renderAdmin(container: HTMLElement) {
  if (
    !currentProfile ||
    (!hasPermission("admin") &&
      !hasPermission("warn_users") &&
      !hasPermission("timeout_users") &&
      !hasPermission("ban_users") &&
      !hasPermission("verify_mods") &&
      !hasPermission("edit_mods") &&
      !hasPermission("delete_mods") &&
      !hasPermission("manage_roles") &&
      !hasPermission("manage_contacts") &&
      !hasPermission("verify_users"))
  ) {
    container.innerHTML =
      '<div class="text-center py-20 text-rose-400 font-bold">Unauthorized.</div>';
    return;
  }

  const isOwner =
    currentUser?.email === "dominumnetwork@gmail.com" ||
    Boolean(currentUser?.isDemoAdmin);
  const isAdmin = hasPermission("admin");

  let activeTab: AdminTab = "users";
  let loadedUsers: any[] = [];
  let loadedMods: any[] = [];

  container.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-(--fw-border)">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-fw-accent mb-1">Staff Console</div>
          <h1 class="font-display text-3xl font-extrabold text-white uppercase tracking-tight">Admin Panel</h1>
        </div>
        <div class="text-xs font-mono text-zinc-400">
          Signed in as <span class="text-white font-semibold">${escapeHtml(currentProfile.username)}</span>
          ${isOwner ? '<span class="ml-2 px-1.5 py-0.5 rounded bg-violet-600/20 border border-violet-500/40 text-fw-accent font-bold uppercase">Owner</span>' : ""}
          ${currentUser?.isDemoAdmin ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold uppercase">Example Account</span>' : ""}
        </div>
      </div>

      <nav class="flex flex-wrap gap-1.5 bg-(--fw-surface) border border-(--fw-border) rounded-lg p-1.5">
        <button data-tab="users" class="admin-tab-btn px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-colors">Users</button>
        <button data-tab="mods" class="admin-tab-btn px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-colors">Mods</button>
        <button data-tab="contacts" class="admin-tab-btn px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-colors">Contacts</button>
        <button data-tab="roles" class="admin-tab-btn px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-colors">Roles &amp; Perms</button>
        <button data-tab="announcement" class="admin-tab-btn px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold transition-colors">Announcement</button>
      </nav>

      <section id="admin-panel-users" class="admin-panel bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-(--fw-border)">
          <div>
            <h2 class="text-lg font-bold text-white">User Moderation</h2>
            <p class="text-xs text-zinc-400">Warn, timeout, ban, terminate, or manually verify user accounts.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <input id="users-search" type="text" placeholder="Filter by username or ID..." class="bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-xs sm:text-sm text-white focus:outline-none w-56" />
            <button id="btn-load-users" class="bg-fw-gradient text-white font-bold py-2 px-4 rounded-md text-xs sm:text-sm transition-all">
              Load Users
            </button>
          </div>
        </div>
        <div id="users-list" class="space-y-3 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
          <p class="text-sm text-zinc-500 py-6 text-center">Click "Load Users" to fetch registered accounts.</p>
        </div>
      </section>

      <section id="admin-panel-mods" class="admin-panel hidden bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-(--fw-border)">
          <div>
            <h2 class="text-lg font-bold text-white">Mod Catalog &amp; Review Queue</h2>
            <p class="text-xs text-zinc-400">Approve unverified submissions, edit release details, or remove mods.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <input id="mods-search" type="text" placeholder="Filter by title, author, ID..." class="bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-xs sm:text-sm text-white focus:outline-none w-56" />
            <button id="btn-load-mods" class="bg-fw-gradient text-white font-bold py-2 px-4 rounded-md text-xs sm:text-sm transition-all">
              Load Mods
            </button>
          </div>
        </div>
        <div id="mods-list" class="space-y-4 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
          <p class="text-sm text-zinc-500 py-6 text-center">Click "Load Mods" to fetch all submissions.</p>
        </div>
      </section>

      <section id="admin-panel-contacts" class="admin-panel hidden bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-(--fw-border)">
          <div>
            <h2 class="text-lg font-bold text-white">Contact Requests</h2>
            <p class="text-xs text-zinc-400">Review support tickets, bug reports, and verification requests.</p>
          </div>
          <button id="btn-load-contacts" class="bg-fw-gradient text-white font-bold py-2 px-4 rounded-md text-xs sm:text-sm transition-all">
            Load Contacts
          </button>
        </div>
        <div id="contacts-list" class="space-y-3 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
          <p class="text-sm text-zinc-500 py-6 text-center">Click "Load Contacts" to fetch messages.</p>
        </div>
      </section>

      <section id="admin-panel-roles" class="admin-panel hidden bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-(--fw-border)">
          <div>
            <h2 class="text-lg font-bold text-white">Custom Roles &amp; Permissions</h2>
            <p class="text-xs text-zinc-400">Create roles, configure staff capabilities, and assign ranks to users.</p>
          </div>
          <button id="btn-load-roles" class="bg-fw-gradient text-white font-bold py-2 px-4 rounded-md text-xs sm:text-sm transition-all">
            Load Roles
          </button>
        </div>

        <div class="bg-(--fw-well) border border-(--fw-border) rounded-md p-4 flex flex-col sm:flex-row gap-2.5">
          <input type="text" id="new-role-name" placeholder="New role name..." class="bg-(--fw-surface) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none flex-1" />
          <div class="flex items-center gap-2 bg-(--fw-surface) border border-(--fw-border) rounded-md px-3 py-2">
            <label for="new-role-color" class="text-xs font-semibold text-zinc-400">Color</label>
            <input type="color" id="new-role-color" value="#7c3aed" class="bg-transparent border-none p-0 w-6 h-6 rounded cursor-pointer" />
          </div>
          <button id="btn-create-role-inline" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-4 rounded-md text-sm transition-colors whitespace-nowrap">
            Create Role
          </button>
        </div>

        <div id="roles-lists" class="space-y-3 max-h-[550px] overflow-y-auto pr-1 custom-scrollbar">
          <p class="text-sm text-zinc-500 py-6 text-center">Click "Load Roles" to manage custom roles.</p>
        </div>
      </section>

      <section id="admin-panel-announcement" class="admin-panel hidden bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-4">
        <div class="pb-4 border-b border-(--fw-border)">
          <h2 class="text-lg font-bold text-white">Global Announcement</h2>
          <p class="text-xs text-zinc-400">Displayed at the top of the home catalog for up to 62 hours.</p>
        </div>
        <textarea id="announcement-text" rows="4" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2.5 text-sm text-white focus:outline-none" placeholder="Enter site-wide notice..."></textarea>
        <button id="btn-send-announcement" class="bg-fw-gradient text-white font-bold py-2.5 px-5 rounded-md text-sm transition-all">
          Publish Announcement
        </button>
      </section>

    </div>
  `;

  const tabBtns = container.querySelectorAll(".admin-tab-btn");
  const tabPanels = container.querySelectorAll(".admin-panel");

  function switchTab(tab: AdminTab) {
    activeTab = tab;
    tabBtns.forEach((b) => {
      const selected = b.getAttribute("data-tab") === activeTab;
      b.className = selected
        ? "admin-tab-btn px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold bg-fw-gradient text-white transition-all"
        : "admin-tab-btn px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold text-zinc-400 hover:text-white hover:bg-(--fw-surface-2) transition-colors";
    });
    tabPanels.forEach((p) => {
      p.classList.toggle("hidden", p.id !== `admin-panel-${activeTab}`);
    });
  }

  tabBtns.forEach((b) => {
    b.addEventListener("click", () => switchTab(b.getAttribute("data-tab") as AdminTab));
  });
  switchTab(activeTab);

  function renderUsersList() {
    const list = document.getElementById("users-list")!;
    const term = ((document.getElementById("users-search") as HTMLInputElement)?.value || "")
      .trim()
      .toLowerCase();

    const visible = loadedUsers.filter((u: any) => {
      if (u.roles?.includes("owner") && !isOwner) return false;
      if (!term) return true;
      return (
        (u.username || "").toLowerCase().includes(term) ||
        (u.userId || "").toLowerCase().includes(term)
      );
    });

    list.innerHTML = "";
    if (visible.length === 0) {
      list.innerHTML = `<p class="text-sm text-zinc-500 py-6 text-center">No matching users found.</p>`;
      return;
    }

    visible.forEach((u: any) => {
      const uid = u.userId;
      const div = document.createElement("div");
      div.className = "bg-(--fw-well) p-4 rounded-md border border-(--fw-border) space-y-3";

      let actionsHtml = `<button class="btn-alert text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Send Alert</button>`;
      if (hasPermission("warn_users") && !u.roles?.includes("owner") && uid !== currentUser?.uid) {
        actionsHtml += `<button class="btn-warn text-xs bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Warn</button>`;
        actionsHtml += `<button class="btn-remove-start text-xs bg-amber-800 hover:bg-amber-700 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Remove Warn</button>`;
      }
      if (hasPermission("timeout_users") && !u.roles?.includes("owner") && uid !== currentUser?.uid) {
        actionsHtml += `<button class="btn-timeout text-xs bg-orange-600 hover:bg-orange-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Timeout</button>`;
      }
      if (hasPermission("ban_users") && !u.roles?.includes("owner") && uid !== currentUser?.uid) {
        actionsHtml += `
          <button class="btn-ban text-xs bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Temp Ban</button>
          <button class="btn-term text-xs bg-rose-800 hover:bg-rose-700 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Terminate</button>
          <button class="btn-unban text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Restore User</button>
        `;
      }
      if (hasPermission("verify_users") && !u.emailVerified) {
        actionsHtml += `<button class="btn-verify-user text-xs bg-cyan-600 hover:bg-cyan-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${uid}">Verify Email</button>`;
      }

      const activeWarningsList = (u.warningsList || []).filter(
        (w: any) => Date.now() - w.timestamp < 30 * 24 * 60 * 60 * 1000,
      );
      const warningsCount = activeWarningsList.length || u.warnings || 0;
      const userRoleNames =
        (u.roles || [])
          .map((rid: string) => allRoles.find((r) => r.id === rid)?.name)
          .filter(Boolean)
          .join(", ") || "Member";

      div.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-bold text-white text-sm">${escapeHtml(u.username)}</span>
              <span class="text-[11px] font-mono text-zinc-500">${escapeHtml(uid)}</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-xs text-zinc-400 mt-1.5 tabular-nums">
              <div>Roles: <span class="text-sky-400 font-semibold">${escapeHtml(userRoleNames)}</span></div>
              <div>Status: <span class="text-fw-accent font-semibold uppercase">${escapeHtml(u.status || "active")}</span></div>
              <div>Verified: <span class="${u.emailVerified ? "text-emerald-400" : "text-amber-400"} font-semibold">${u.emailVerified ? "Yes" : "No"}</span></div>
              <div>Warnings: <span class="text-zinc-200 font-semibold">${warningsCount}/5</span></div>
            </div>
            ${u.timeoutUntil && u.timeoutUntil > Date.now() ? `<p class="text-xs text-orange-400 mt-1">Timeout Until: ${new Date(u.timeoutUntil).toLocaleString()}</p>` : ""}
            ${u.banReason ? `<p class="text-xs text-rose-400 mt-1">Reason: ${escapeHtml(u.banReason)}</p>` : ""}
            ${u.unreadWarning ? `<p class="text-xs text-amber-400 mt-1">Unread Warning: ${escapeHtml(u.unreadWarning)}</p>` : ""}
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5 pt-2 border-t border-(--fw-border)/80">${actionsHtml}</div>
      `;
      list.appendChild(div);
    });

    list.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const target = e.currentTarget as HTMLButtonElement;
        const id = target.dataset.id!;

        try {
          if (target.classList.contains("btn-alert")) {
            showPrompt("Send Alert", "Enter real-time message to send to user:", async (msg) => {
              if (msg) {
                try {
                  const { error: upErr } = await supabase
                    .from("users")
                    .update({ unreadAlert: msg, updatedAt: new Date().toISOString() })
                    .eq("userId", id);
                  if (upErr) throw upErr;
                  showModal("Success", "Alert sent.");
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, `users/${id}`);
                }
              }
            });
          } else if (target.classList.contains("btn-warn")) {
            showPrompt("Warn User", "Warning reason?", async (reason) => {
              if (reason) {
                try {
                  const { data: uData, error: getErr } = await supabase
                    .from("users")
                    .select("warningsList")
                    .eq("userId", id)
                    .maybeSingle();
                  if (getErr) throw getErr;
                  if (!uData) return;

                  const currentWarns = uData.warningsList || [];
                  const active = currentWarns.filter(
                    (w: any) => Date.now() - w.timestamp < 30 * 24 * 60 * 60 * 1000,
                  );
                  active.push({ id: crypto.randomUUID(), reason, timestamp: Date.now() });

                  if (active.length >= 5) {
                    const { error: upErr } = await supabase
                      .from("users")
                      .update({
                        warningsList: active,
                        warnings: active.length,
                        unreadWarning: reason,
                        status: "terminated",
                        banReason: "Reached 5 active warnings.",
                        updatedAt: new Date().toISOString(),
                      })
                      .eq("userId", id);
                    if (upErr) throw upErr;
                    showModal("Warning Issued", "User reached 5 warnings and was terminated.");
                  } else {
                    const { error: upErr } = await supabase
                      .from("users")
                      .update({
                        warningsList: active,
                        warnings: active.length,
                        unreadWarning: reason,
                        updatedAt: new Date().toISOString(),
                      })
                      .eq("userId", id);
                    if (upErr) throw upErr;
                    showModal("Warning Issued", `Warned user. Count: ${active.length}/5`);
                  }
                  document.getElementById("btn-load-users")?.click();
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, `users/${id}`);
                }
              }
            });
          } else if (target.classList.contains("btn-remove-start")) {
            const { data: uData, error: getErr } = await supabase
              .from("users")
              .select("warningsList")
              .eq("userId", id)
              .maybeSingle();
            if (getErr) throw getErr;
            if (!uData) return;

            const currentWarns = (uData.warningsList || []).filter(
              (w: any) => Date.now() - w.timestamp < 30 * 24 * 60 * 60 * 1000,
            );
            if (currentWarns.length === 0) {
              showModal("Notice", "This user has no active warnings.");
              return;
            }
            currentWarns.pop();
            const { error: upErr } = await supabase
              .from("users")
              .update({
                warningsList: currentWarns,
                warnings: currentWarns.length,
                updatedAt: new Date().toISOString(),
              })
              .eq("userId", id);
            if (upErr) throw upErr;
            showModal("Success", "Removed latest warning.");
            document.getElementById("btn-load-users")?.click();
          } else if (target.classList.contains("btn-timeout")) {
            showPrompt("Timeout User", "Timeout for how many hours? (0 to clear)", async (hours) => {
              if (hours !== "") {
                const ms = hours === "0" ? 0 : Date.now() + parseFloat(hours) * 60 * 60 * 1000;
                const { error: upErr } = await supabase
                  .from("users")
                  .update({ timeoutUntil: ms, updatedAt: new Date().toISOString() })
                  .eq("userId", id);
                if (upErr) throw upErr;
                showModal("Success", "Timeout updated.");
                document.getElementById("btn-load-users")?.click();
              }
            });
          } else if (target.classList.contains("btn-ban")) {
            showPrompt("Ban User", "Ban reason?", (reason) => {
              if (reason) {
                showPrompt("Ban User", "Ban for how many days?", async (days) => {
                  if (days) {
                    const ms = Date.now() + parseFloat(days) * 24 * 60 * 60 * 1000;
                    const { error: upErr } = await supabase
                      .from("users")
                      .update({
                        status: "banned",
                        banReason: reason,
                        banUntil: ms,
                        updatedAt: new Date().toISOString(),
                      })
                      .eq("userId", id);
                    if (upErr) throw upErr;
                    document.getElementById("btn-load-users")?.click();
                  }
                });
              }
            });
          } else if (target.classList.contains("btn-term")) {
            showPrompt("Terminate User", "Termination reason?", async (reason) => {
              if (reason) {
                const { error: upErr } = await supabase
                  .from("users")
                  .update({
                    status: "terminated",
                    banReason: reason,
                    updatedAt: new Date().toISOString(),
                  })
                  .eq("userId", id);
                if (upErr) throw upErr;
                document.getElementById("btn-load-users")?.click();
              }
            });
          } else if (target.classList.contains("btn-unban")) {
            const { error: upErr } = await supabase
              .from("users")
              .update({
                status: "active",
                banReason: "",
                banUntil: 0,
                timeoutUntil: 0,
                updatedAt: new Date().toISOString(),
              })
              .eq("userId", id);
            if (upErr) throw upErr;
            document.getElementById("btn-load-users")?.click();
          } else if (target.classList.contains("btn-verify-user")) {
            const { error: upErr } = await supabase
              .from("users")
              .update({ emailVerified: true, updatedAt: new Date().toISOString() })
              .eq("userId", id);
            if (upErr) throw upErr;
            showModal("Success", "User email manually verified.");
            document.getElementById("btn-load-users")?.click();
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${id}`);
        }
      });
    });
  }

  document.getElementById("users-search")?.addEventListener("input", renderUsersList);

  document.getElementById("btn-load-users")?.addEventListener("click", async () => {
    const list = document.getElementById("users-list")!;
    list.innerHTML = `<p class="text-sm text-zinc-400 py-4 text-center">Loading users...</p>`;
    try {
      const { data: users, error } = await supabase
        .from("users")
        .select("*")
        .order("createdAt", { ascending: false });
      if (error) throw error;
      loadedUsers = users || [];
      renderUsersList();
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, "users");
    }
  });

  function renderModsList() {
    const list = document.getElementById("mods-list")!;
    const term = ((document.getElementById("mods-search") as HTMLInputElement)?.value || "")
      .trim()
      .toLowerCase();

    const filtered = loadedMods.filter((m: any) => {
      if (!term) return true;
      return (
        (m.title || "").toLowerCase().includes(term) ||
        (m.uploaderName || "").toLowerCase().includes(term) ||
        (m.id || "").toLowerCase().includes(term)
      );
    });

    list.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 pb-2 mb-3 border-b border-(--fw-border)">Unverified Queue</h3>
          <div id="unverified-mods-container" class="flex flex-col gap-3"></div>
        </div>
        <div>
          <h3 class="text-sm font-bold uppercase tracking-wider text-emerald-400 pb-2 mb-3 border-b border-(--fw-border)">Verified Catalog</h3>
          <div id="verified-mods-container" class="flex flex-col gap-3"></div>
        </div>
      </div>
    `;

    const unvContainer = list.querySelector("#unverified-mods-container")!;
    const vContainer = list.querySelector("#verified-mods-container")!;
    let hasUnverified = false;
    let hasVerified = false;

    filtered.forEach((m: any) => {
      const div = document.createElement("div");
      div.className = "bg-(--fw-well) p-4 rounded-md border border-(--fw-border) space-y-2.5";

      let modActions = "";
      if (hasPermission("verify_mods")) {
        modActions += `
          <button class="btn-toggle-verify text-xs ${
            m.verified ? "bg-amber-600 hover:bg-amber-500" : "bg-emerald-600 hover:bg-emerald-500"
          } text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${m.id}" data-verified="${!!m.verified}">
            ${m.verified ? "Unverify" : "Verify"}
          </button>
        `;
      }
      if (hasPermission("edit_mods")) {
        modActions += `<button class="btn-edit-mod text-xs bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${m.id}">Edit</button>`;
      }
      if (hasPermission("delete_mods")) {
        modActions += `<button class="btn-del-mod text-xs bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1.5 rounded font-semibold transition-colors" data-id="${m.id}">Delete</button>`;
      }

      div.innerHTML = `
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <a href="#/mod/${m.id}" class="font-bold text-white text-sm hover:text-fw-accent transition-colors">${escapeHtml(m.title)}</a>
            <span class="text-[11px] font-mono text-zinc-500">${escapeHtml(m.id)}</span>
          </div>
          <p class="text-xs text-zinc-400 mt-0.5">By ${escapeHtml(m.uploaderName || "Unknown")}</p>
        </div>
        <div class="flex flex-wrap gap-1.5">${modActions}</div>
      `;

      if (m.verified) {
        vContainer.appendChild(div);
        hasVerified = true;
      } else {
        unvContainer.appendChild(div);
        hasUnverified = true;
      }
    });

    if (!hasUnverified) {
      unvContainer.innerHTML = '<p class="text-zinc-500 text-xs py-3">No unverified mods.</p>';
    }
    if (!hasVerified) {
      vContainer.innerHTML = '<p class="text-zinc-500 text-xs py-3">No verified mods.</p>';
    }

    list.querySelectorAll(".btn-edit-mod").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const target = e.currentTarget as HTMLButtonElement;
        const id = target.dataset.id!;
        const origText = target.textContent;
        target.textContent = "Loading...";

        try {
          const { data: mod, error: getErr } = await supabase
            .from("mods")
            .select("*")
            .eq("id", id)
            .maybeSingle();
          if (getErr) throw getErr;
          if (!mod) return;

          target.textContent = origText;

          const modalDiv = document.createElement("div");
          modalDiv.className = "fixed inset-0 bg-(--fw-bg)/85 z-[200] flex flex-col p-4 sm:p-8 overflow-y-auto";
          modalDiv.innerHTML = `
            <div class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 sm:p-8 max-w-3xl w-full mx-auto my-auto space-y-4">
              <h2 class="text-xl font-bold text-white border-b border-(--fw-border) pb-3">Edit Mod: ${escapeHtml(mod.title || "")}</h2>
              <div class="space-y-3">
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Title</label>
                  <input type="text" id="edit-mod-title" value="${escapeHtml(mod.title || "")}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" />
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Description</label>
                  <textarea id="edit-mod-desc" rows="4" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none">${escapeHtml(mod.description || "")}</textarea>
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Embed URL</label>
                  <input type="text" id="edit-mod-embedUrl" value="${escapeHtml(mod.embedUrl || "")}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" />
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">HTML Code</label>
                  <textarea id="edit-mod-html" rows="4" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-xs font-mono text-white focus:outline-none">${escapeHtml(mod.htmlCode || "")}</textarea>
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Download URL</label>
                  <input type="text" id="edit-mod-download" value="${escapeHtml(mod.downloadUrl || "")}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" />
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Cover Image URL</label>
                  <input type="text" id="edit-mod-cover" value="${escapeHtml(mod.coverImageUrl || "")}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" />
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Background Image URL</label>
                  <input type="text" id="edit-mod-background" value="${escapeHtml(mod.backgroundImageUrl || "")}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" />
                </div>
              </div>
              <div class="flex gap-3 pt-4 border-t border-(--fw-border)">
                <button id="btn-edit-mod-save" class="bg-fw-gradient px-5 py-2 rounded-md text-white text-sm font-bold transition-all">Save Changes</button>
                <button id="btn-edit-mod-cancel" class="bg-(--fw-surface-2) hover:bg-(--fw-border) border border-[#342c61] px-5 py-2 rounded-md text-zinc-200 text-sm font-bold transition-colors">Cancel</button>
              </div>
            </div>
          `;
          document.body.appendChild(modalDiv);

          modalDiv.querySelector("#btn-edit-mod-cancel")?.addEventListener("click", () => modalDiv.remove());

          modalDiv.querySelector("#btn-edit-mod-save")?.addEventListener("click", async () => {
            const title = (modalDiv.querySelector("#edit-mod-title") as HTMLInputElement).value;
            const desc = (modalDiv.querySelector("#edit-mod-desc") as HTMLTextAreaElement).value;
            const embedUrl = (modalDiv.querySelector("#edit-mod-embedUrl") as HTMLInputElement).value;
            const htmlCode = (modalDiv.querySelector("#edit-mod-html") as HTMLTextAreaElement).value;
            const downloadUrl = (modalDiv.querySelector("#edit-mod-download") as HTMLInputElement).value;
            const coverImage = (modalDiv.querySelector("#edit-mod-cover") as HTMLInputElement).value;
            const backgroundImage = (modalDiv.querySelector("#edit-mod-background") as HTMLInputElement).value;

            const btnSave = modalDiv.querySelector("#btn-edit-mod-save") as HTMLButtonElement;
            btnSave.textContent = "Saving...";
            btnSave.disabled = true;

            try {
              const { error: upErr } = await supabase
                .from("mods")
                .update({
                  title: title.trim(),
                  description: desc.trim(),
                  embedUrl: embedUrl.trim(),
                  htmlCode: htmlCode.trim(),
                  downloadUrl: downloadUrl.trim(),
                  coverImageUrl: coverImage.trim(),
                  backgroundImageUrl: backgroundImage.trim(),
                  updatedAt: new Date().toISOString(),
                })
                .eq("id", id);
              if (upErr) throw upErr;

              modalDiv.remove();
              document.getElementById("btn-load-mods")?.click();
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, `mods/${id}`);
              btnSave.textContent = "Save Changes";
              btnSave.disabled = false;
            }
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `mods/${id}`);
          target.textContent = origText;
        }
      });
    });

    list.querySelectorAll(".btn-del-mod").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const id = (e.currentTarget as HTMLButtonElement).dataset.id!;
        showModal(
          "Confirm Delete",
          "Delete this mod permanently? This cannot be undone.",
          async () => {
            try {
              const { error: delErr } = await supabase.from("mods").delete().eq("id", id);
              if (delErr) throw delErr;
              showModal("Success", "Mod deleted.");
              document.getElementById("btn-load-mods")?.click();
            } catch (err) {
              handleFirestoreError(err, OperationType.DELETE, `mods/${id}`);
            }
          },
          () => {},
        );
      });
    });

    list.querySelectorAll(".btn-toggle-verify").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const target = e.currentTarget as HTMLButtonElement;
        const id = target.dataset.id!;
        const currentVerified = target.dataset.verified === "true";
        try {
          const { error: upErr } = await supabase
            .from("mods")
            .update({ verified: !currentVerified, updatedAt: new Date().toISOString() })
            .eq("id", id);
          if (upErr) throw upErr;
          document.getElementById("btn-load-mods")?.click();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `mods/${id}`);
        }
      });
    });
  }

  document.getElementById("mods-search")?.addEventListener("input", renderModsList);

  document.getElementById("btn-load-mods")?.addEventListener("click", async () => {
    const list = document.getElementById("mods-list")!;
    list.innerHTML = `<p class="text-sm text-zinc-400 py-4 text-center">Loading mods...</p>`;
    try {
      const { data: mods, error } = await supabase
        .from("mods")
        .select("id, title, uploaderId, uploaderName, verified, createdAt")
        .order("createdAt", { ascending: false });
      if (error) throw error;
      loadedMods = mods || [];
      renderModsList();
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, "mods");
    }
  });

  document.getElementById("btn-load-contacts")?.addEventListener("click", async () => {
    const list = document.getElementById("contacts-list")!;
    list.innerHTML = `<p class="text-sm text-zinc-400 py-4 text-center">Loading contacts...</p>`;
    try {
      const { data: contacts, error } = await supabase
        .from("contacts")
        .select("*")
        .order("createdAt", { ascending: false });
      if (error) throw error;

      const contactRows = contacts || [];
      list.innerHTML = "";
      if (contactRows.length === 0) {
        list.innerHTML = `<p class="text-sm text-zinc-500 py-6 text-center">No contact requests found.</p>`;
        return;
      }

      const userIds = Array.from(new Set(contactRows.map((c: any) => c.userId).filter(Boolean)));
      const userCache = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: userRows } = await supabase
          .from("users")
          .select("userId, username")
          .in("userId", userIds);
        (userRows || []).forEach((u: any) => userCache.set(u.userId, u.username));
      }

      for (const c of contactRows) {
        const username = userCache.get(c.userId) || "Unknown User";
        const div = document.createElement("div");
        div.className =
          "bg-(--fw-well) p-4 rounded-md border border-(--fw-border) flex flex-col sm:flex-row justify-between gap-4";

        let tagColor = "bg-(--fw-border)";
        if (c.status === "Solved") tagColor = "bg-emerald-600";
        if (c.status === "Bug") tagColor = "bg-rose-600";
        if (c.status === "Working on it") tagColor = "bg-blue-600";

        div.innerHTML = `
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-1">
              <span class="font-bold text-white text-sm">${escapeHtml(username)}</span>
              <span class="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${tagColor} text-white">${escapeHtml(c.status || "Unsolved")}</span>
              <span class="text-xs text-zinc-400 capitalize">${escapeHtml(c.reason)}</span>
            </div>
            <p class="font-semibold text-zinc-200 text-sm">${escapeHtml(c.title)}</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button class="btn-contact-view text-xs bg-(--fw-surface-2) hover:bg-(--fw-border) border border-[#342c61] text-zinc-200 px-2.5 py-1.5 rounded font-semibold" data-msg="${escapeHtml(c.message)}">View</button>
            <button class="btn-contact-alert text-xs bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1.5 rounded font-semibold" data-userid="${c.userId}">Send Alert</button>
            <button class="btn-contact-tag text-xs bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1.5 rounded font-semibold" data-id="${c.id}">Set Tag</button>
            ${isAdmin ? `<button class="btn-contact-del text-xs bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1.5 rounded font-semibold" data-id="${c.id}">Delete</button>` : ""}
          </div>
        `;
        list.appendChild(div);
      }

      list.querySelectorAll(".btn-contact-view").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          showModal("Contact Message", (e.currentTarget as HTMLElement).dataset.msg!);
        });
      });

      list.querySelectorAll(".btn-contact-alert").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const uId = (e.currentTarget as HTMLElement).dataset.userid!;
          showPrompt("Send Alert", "Enter message to send to user:", async (msg) => {
            if (msg) {
              try {
                const { error: upErr } = await supabase
                  .from("users")
                  .update({ unreadAlert: msg, updatedAt: new Date().toISOString() })
                  .eq("userId", uId);
                if (upErr) throw upErr;
                showModal("Success", "Alert sent.");
              } catch (err) {
                handleFirestoreError(err, OperationType.UPDATE, "users");
              }
            }
          });
        });
      });

      list.querySelectorAll(".btn-contact-tag").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const id = (e.currentTarget as HTMLElement).dataset.id!;
          showPrompt("Set Tag", "Enter tag (e.g. Unsolved, Solved, Bug, Working on it):", async (tag) => {
            if (tag) {
              try {
                const { error: upErr } = await supabase
                  .from("contacts")
                  .update({ status: tag, updatedAt: new Date().toISOString() })
                  .eq("id", id);
                if (upErr) throw upErr;
                document.getElementById("btn-load-contacts")?.click();
              } catch (err) {
                handleFirestoreError(err, OperationType.UPDATE, "contacts");
              }
            }
          });
        });
      });

      list.querySelectorAll(".btn-contact-del").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const id = (e.currentTarget as HTMLElement).dataset.id!;
          showModal(
            "Delete Contact",
            "Are you sure you want to delete this contact entry?",
            async () => {
              try {
                const { error: delErr } = await supabase.from("contacts").delete().eq("id", id);
                if (delErr) throw delErr;
                document.getElementById("btn-load-contacts")?.click();
              } catch (err) {
                handleFirestoreError(err, OperationType.DELETE, "contacts");
              }
            },
            () => {},
          );
        });
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, "contacts");
    }
  });

  document.getElementById("btn-create-role-inline")?.addEventListener("click", async () => {
    const nameInput = document.getElementById("new-role-name") as HTMLInputElement;
    const colorInput = document.getElementById("new-role-color") as HTMLInputElement;
    const name = nameInput?.value.trim();
    const color = colorInput?.value.trim() || "#7c3aed";

    if (!name) {
      showModal("Error", "Role name cannot be empty.");
      return;
    }

    try {
      const now = new Date().toISOString();
      const { error } = await supabase.from("custom_roles").insert({
        id: crypto.randomUUID(),
        name,
        color,
        permissions: [],
        ownerOnly: false,
        createdAt: now,
        updatedAt: now,
      });
      if (error) throw error;
      nameInput.value = "";
      document.getElementById("btn-load-roles")?.click();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "custom_roles");
    }
  });

  document.getElementById("btn-load-roles")?.addEventListener("click", async () => {
    const list = document.getElementById("roles-lists")!;
    list.innerHTML = `<p class="text-sm text-zinc-400 py-4 text-center">Loading roles...</p>`;
    try {
      const { data: roles, error } = await supabase.from("custom_roles").select("*");
      if (error) throw error;

      list.innerHTML = "";
      if (!roles || roles.length === 0) {
        list.innerHTML = `<p class="text-sm text-zinc-500 py-6 text-center">No custom roles found.</p>`;
        return;
      }

      roles.forEach((role: any) => {
        const div = document.createElement("div");
        div.className =
          "bg-(--fw-well) p-4 rounded-md border border-(--fw-border) flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4";
        const permNames = (role.permissions || [])
          .map((pId: string) => AVAILABLE_PERMS.find((p) => p.id === pId)?.name || pId)
          .join(", ");

        div.innerHTML = `
          <div class="flex items-start gap-3">
            <span class="w-4 h-4 rounded-sm shrink-0 mt-0.5 border border-black/40" style="background-color: ${escapeHtml(role.color)}"></span>
            <div>
              <div class="flex items-center gap-2">
                <span class="font-bold text-white text-sm">${escapeHtml(role.name)}</span>
                ${role.ownerOnly ? `<span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-violet-600/20 border border-violet-500/40 text-fw-accent">Owner Only</span>` : ""}
              </div>
              <span class="text-xs text-zinc-400 block mt-0.5 break-all">Permissions: ${escapeHtml(permNames || "None")}</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button class="btn-role-edit text-xs bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1.5 rounded font-semibold" data-id="${role.id}" data-name="${escapeHtml(role.name)}" data-color="${escapeHtml(role.color)}" data-perms="${escapeHtml((role.permissions || []).join(","))}" data-owneronly="${role.ownerOnly ? "true" : "false"}">Edit</button>
            <button class="btn-role-apply text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded font-semibold" data-id="${role.id}" data-name="${escapeHtml(role.name)}" data-owneronly="${role.ownerOnly ? "true" : "false"}">Give to User</button>
            <button class="btn-role-del text-xs bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1.5 rounded font-semibold" data-id="${role.id}" data-owneronly="${role.ownerOnly ? "true" : "false"}">Delete</button>
          </div>
        `;
        list.appendChild(div);
      });

      list.querySelectorAll(".btn-role-edit").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const target = e.currentTarget as HTMLButtonElement;
          const id = target.dataset.id!;
          const oldName = target.dataset.name!;
          const oldColor = target.dataset.color!;
          const oldPerms = target.dataset.perms!;
          const oldOwnerOnly = target.dataset.owneronly === "true";

          if (oldOwnerOnly && !isOwner) {
            showModal("Error", "Only the Owner can edit this role.");
            return;
          }

          const oldPermsArr = oldPerms.split(",").map((p) => p.trim()).filter(Boolean);
          const permsHtml = AVAILABLE_PERMS.map((perm) => {
            if (perm.id === "admin" && !isOwner) return "";
            const isChecked = oldPermsArr.includes(perm.id);
            return `
              <label class="flex items-center justify-between cursor-pointer py-2 border-b border-(--fw-border) last:border-0 px-2 rounded hover:bg-(--fw-surface-2)">
                <span class="text-xs sm:text-sm font-medium text-zinc-200">${perm.name}</span>
                <input type="checkbox" value="${perm.id}" class="w-4 h-4 rounded bg-(--fw-well) border-[#342c61] accent-violet-500 perm-checkbox" ${isChecked ? "checked" : ""} />
              </label>
            `;
          }).join("");

          const modalDiv = document.createElement("div");
          modalDiv.className = "fixed inset-0 bg-(--fw-bg)/85 z-[200] flex items-center justify-center p-4";
          modalDiv.innerHTML = `
            <div class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 w-full max-w-md space-y-4">
              <h2 class="text-lg font-bold text-white border-b border-(--fw-border) pb-3">Edit Role</h2>
              <div class="space-y-3">
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Role Name</label>
                  <input type="text" id="edit-role-name" value="${escapeHtml(oldName)}" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" />
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Color</label>
                  <div class="flex items-center gap-2 bg-(--fw-well) border border-(--fw-border) rounded-md px-3 py-2">
                    <input type="color" id="edit-role-color" value="${escapeHtml(oldColor)}" class="bg-transparent border-none p-0 w-7 h-7 rounded cursor-pointer" />
                    <span class="text-xs font-mono text-zinc-400" id="color-hex-display">${escapeHtml(oldColor)}</span>
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">Permissions</label>
                  <div class="bg-(--fw-well) border border-(--fw-border) rounded-md px-2 py-1 max-h-52 overflow-y-auto custom-scrollbar">
                    ${permsHtml}
                  </div>
                </div>
                ${
                  isOwner
                    ? `
                  <label class="flex items-center gap-2 pt-2 cursor-pointer">
                    <input type="checkbox" id="edit-role-owneronly" ${oldOwnerOnly ? "checked" : ""} class="w-4 h-4 rounded bg-(--fw-well) border-[#342c61] accent-violet-500" />
                    <span class="text-xs font-bold text-fw-accent">Owner Only (Only the owner can give or edit this role)</span>
                  </label>
                `
                    : ""
                }
              </div>
              <div class="flex gap-2.5 pt-3 border-t border-(--fw-border)">
                <button id="btn-edit-role-save" class="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded-md text-sm transition-colors">Save</button>
                <button id="btn-edit-role-cancel" class="flex-1 bg-(--fw-surface-2) hover:bg-(--fw-border) border border-[#342c61] text-zinc-200 font-bold py-2 rounded-md text-sm transition-colors">Cancel</button>
              </div>
            </div>
          `;
          document.body.appendChild(modalDiv);

          const colorPicker = modalDiv.querySelector("#edit-role-color") as HTMLInputElement;
          const colorDisplay = modalDiv.querySelector("#color-hex-display") as HTMLSpanElement;
          colorPicker.addEventListener("input", (ev) => {
            colorDisplay.textContent = (ev.target as HTMLInputElement).value;
          });

          modalDiv.querySelector("#btn-edit-role-cancel")?.addEventListener("click", () => modalDiv.remove());

          modalDiv.querySelector("#btn-edit-role-save")?.addEventListener("click", async () => {
            const newName = (modalDiv.querySelector("#edit-role-name") as HTMLInputElement).value.trim();
            const newColor = (modalDiv.querySelector("#edit-role-color") as HTMLInputElement).value.trim();
            const ownerOnlyCheckbox = modalDiv.querySelector("#edit-role-owneronly") as HTMLInputElement | null;
            const newOwnerOnly = ownerOnlyCheckbox ? ownerOnlyCheckbox.checked : oldOwnerOnly;
            const checkboxes = modalDiv.querySelectorAll(".perm-checkbox:checked") as NodeListOf<HTMLInputElement>;
            const perms = Array.from(checkboxes).map((cb) => cb.value);

            if (!newName) return showModal("Error", "Role name cannot be empty.");

            const saveBtn = modalDiv.querySelector("#btn-edit-role-save") as HTMLButtonElement;
            saveBtn.textContent = "Saving...";
            saveBtn.disabled = true;

            try {
              const { error: upErr } = await supabase
                .from("custom_roles")
                .update({
                  name: newName,
                  color: newColor,
                  permissions: perms,
                  ownerOnly: newOwnerOnly,
                  updatedAt: new Date().toISOString(),
                })
                .eq("id", id);
              if (upErr) throw upErr;

              modalDiv.remove();
              document.getElementById("btn-load-roles")?.click();
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, "custom_roles");
              saveBtn.disabled = false;
              saveBtn.textContent = "Save";
            }
          });
        });
      });

      list.querySelectorAll(".btn-role-apply").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const target = e.currentTarget as HTMLButtonElement;
          const roleId = target.dataset.id!;
          const roleName = target.dataset.name!;
          const ownerOnly = target.dataset.owneronly === "true";

          if (ownerOnly && !isOwner) {
            showModal("Error", "Only the Owner can give this role.");
            return;
          }

          showPrompt("Give Role to User", "Enter the exact User ID to give this role to:", async (uid) => {
            if (!uid) return;
            try {
              const { data: userData, error: getErr } = await supabase
                .from("users")
                .select("roles")
                .eq("userId", uid)
                .maybeSingle();
              if (getErr) throw getErr;
              if (!userData) {
                showModal("Error", "User not found.");
                return;
              }

              const currentRoles: string[] = Array.isArray(userData.roles)
                ? [...userData.roles]
                : [];
              if (!currentRoles.includes(roleId)) {
                currentRoles.push(roleId);
              }

              const permsSet = new Set<string>();
              if (currentRoles.length > 0) {
                const { data: roleRows } = await supabase
                  .from("custom_roles")
                  .select("permissions")
                  .in("id", currentRoles);
                (roleRows || []).forEach((r: any) => {
                  (r.permissions || []).forEach((p: string) => permsSet.add(p));
                });
              }

              const { error: upErr } = await supabase
                .from("users")
                .update({
                  roles: currentRoles,
                  permissions: Array.from(permsSet),
                  updatedAt: new Date().toISOString(),
                })
                .eq("userId", uid);
              if (upErr) throw upErr;

              showModal("Success", `Gave the role "${roleName}" to the user.`);
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
            }
          });
        });
      });

      list.querySelectorAll(".btn-role-del").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const target = e.currentTarget as HTMLButtonElement;
          const id = target.dataset.id!;
          const ownerOnly = target.dataset.owneronly === "true";

          if (ownerOnly && !isOwner) {
            showModal("Error", "Only the Owner can delete this role.");
            return;
          }

          showModal(
            "Delete Role",
            "Are you sure you want to delete this custom role?",
            async () => {
              try {
                const { error: delErr } = await supabase.from("custom_roles").delete().eq("id", id);
                if (delErr) throw delErr;
                document.getElementById("btn-load-roles")?.click();
              } catch (err) {
                handleFirestoreError(err, OperationType.DELETE, "custom_roles");
              }
            },
            () => {},
          );
        });
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, "custom_roles");
    }
  });

  document.getElementById("btn-send-announcement")?.addEventListener("click", async () => {
    const text = (document.getElementById("announcement-text") as HTMLTextAreaElement).value.trim();
    if (!text) {
      showModal("Error", "Announcement text cannot be empty.");
      return;
    }

    const btn = document.getElementById("btn-send-announcement") as HTMLButtonElement;
    btn.textContent = "Publishing...";
    btn.disabled = true;

    try {
      const { error } = await supabase.from("system_settings").upsert(
        {
          id: "announcement",
          text,
          timestamp: Date.now(),
          updatedAt: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (error) throw error;
      showModal("Success", "Announcement published successfully.");
      (document.getElementById("announcement-text") as HTMLTextAreaElement).value = "";
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, "system_settings/announcement");
    } finally {
      btn.textContent = "Publish Announcement";
      btn.disabled = false;
    }
  });


}
