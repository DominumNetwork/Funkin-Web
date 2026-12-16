import { supabase } from "../lib/supabase";
import { currentUser, showModal } from "../main";
import { handleFirestoreError, OperationType } from "../lib/ErrorHandler";

export function renderContact(container: HTMLElement) {
  container.innerHTML = `
    <div class="max-w-xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
      <div class="pb-5 border-b border-(--fw-border)">
        <h1 class="font-display text-3xl font-extrabold text-white uppercase tracking-tight">Contact Staff</h1>
        <p class="text-sm text-zinc-400 mt-1">Send a suggestion, report an issue, or request manual verification.</p>
      </div>

      <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6">
        <form id="contact-form" class="space-y-4">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Reason for Contact</label>
            <select id="contact-reason" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white" required>
              <option value="" disabled selected>Select a reason...</option>
              <option value="suggestion">Leave a suggestion</option>
              <option value="issue">Report an issue</option>
              <option value="verification">Request manual verification</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Subject</label>
            <input type="text" id="contact-title" required minlength="3" maxlength="100" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white" placeholder="Brief summary" />
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Message</label>
            <textarea id="contact-message" required minlength="10" maxlength="2000" rows="5" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white resize-none" placeholder="Provide details here..."></textarea>
          </div>

          <button type="submit" class="w-full bg-fw-gradient text-white font-bold py-2.5 rounded-md text-sm transition-all disabled:opacity-50">
            Send Message
          </button>
        </form>
      </section>
    </div>
  `;

  container.querySelector("#contact-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const reason = (document.getElementById("contact-reason") as HTMLSelectElement).value;
    const title = (document.getElementById("contact-title") as HTMLInputElement).value;
    const message = (document.getElementById("contact-message") as HTMLTextAreaElement).value;

    if (!currentUser) {
      showModal("Error", "You must be logged in to send a contact message.");
      return;
    }

    const formEl = e.target as HTMLFormElement;
    const submitBtn = formEl.querySelector("button[type='submit']") as HTMLButtonElement;

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending...";

      const now = new Date().toISOString();
      const { error } = await supabase.from("contacts").insert({
        id: crypto.randomUUID(),
        userId: currentUser.uid,
        reason,
        title,
        message,
        status: "Unsolved",
        createdAt: now,
        updatedAt: now,
      });

      if (error) throw error;

      showModal("Success", "Your message has been sent successfully!");
      formEl.reset();
    } catch (err: any) {
      handleFirestoreError(err, OperationType.CREATE, "contacts");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Message";
    }
  });
}
