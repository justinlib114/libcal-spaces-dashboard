"use strict";

(() => {
  if (!window.dashboardConfig.features.messages) return;
  const PRESETS = [["", "Choose a preset or enter a custom message"], ...window.dashboardConfig.presets];
  let pods = {};
  const STATUS = {
    none: "No message sent",
    queued: "Queued — awaiting tablet",
    displayed: "Displayed — awaiting acknowledgment",
    acknowledged: "Acknowledged",
    "expired-undelivered": "Expired — not confirmed displayed",
    "expired-unacknowledged": "Expired — not acknowledged",
    replaced: "Replaced by a newer message",
  };
  let pendingRequest = false;
  let statusTimer = null;
  let statusGeneration = 0;

  function init() {
    const controls = document.querySelector(".controls");
    const rows = document.getElementById("rows");
    if (!controls || !rows) return;

    const mainButton = document.createElement("button");
    mainButton.type = "button";
    mainButton.className = "btn-tablet-message";
    mainButton.textContent = "Send Tablet Message";
    controls.appendChild(mainButton);

    const dialog = document.createElement("dialog");
    dialog.className = "tablet-message-dialog";
    dialog.setAttribute("aria-labelledby", "tablet-message-title");
    dialog.innerHTML = `
      <form id="tablet-message-form">
        <h2 id="tablet-message-title">Send Tablet Message</h2>
        <label for="tablet-message-recipient">Recipient</label>
        <select id="tablet-message-recipient" required></select>
        <label for="tablet-message-preset">Preset message</label>
        <select id="tablet-message-preset"></select>
        <label for="tablet-message-text">Message</label>
        <textarea id="tablet-message-text" required maxlength="350" rows="4" placeholder="Enter a general message for the tablet."></textarea>
        <p class="tablet-message-note">Do not include patron names, library card numbers, or sensitive details. A new message replaces any active message on the selected tablet(s).</p>
        <label for="tablet-message-duration">Expires after sending</label>
        <select id="tablet-message-duration">
          <option value="15">15 seconds</option>
          <option value="30" selected>30 seconds</option>
          <option value="60">1 minute</option>
          <option value="120">2 minutes (allow time to acknowledge)</option>
        </select>
        <label class="tablet-message-check"><input id="tablet-message-sound" type="checkbox" checked> Play notification sound</label>
        <div class="tablet-message-actions">
          <button id="tablet-message-close" type="button">Close</button>
          <button id="tablet-message-submit" type="submit" class="btn-tablet-message">Send Message</button>
        </div>
        <p id="tablet-message-feedback" role="status" aria-live="polite"></p>
      </form>
      <section aria-labelledby="tablet-message-status-title">
        <h3 id="tablet-message-status-title">Latest message status</h3>
        <p class="tablet-message-note">Acknowledgment confirms a tap on the tablet screen, not the identity of the patron.</p>
        <div id="tablet-message-status" aria-live="polite">Loading status…</div>
      </section>`;
    document.body.appendChild(dialog);

    const byId = (id) => document.getElementById(id);
    const form = byId("tablet-message-form");
    const recipient = byId("tablet-message-recipient");
    const preset = byId("tablet-message-preset");
    const message = byId("tablet-message-text");
    const feedback = byId("tablet-message-feedback");
    const status = byId("tablet-message-status");
    const submit = byId("tablet-message-submit");

    function updateChoices() {
      const prior = recipient.value;
      recipient.replaceChildren(new Option("Choose a recipient", ""));
      Object.entries(pods).forEach(([id,name]) => recipient.add(new Option(name,id)));
      if (Object.keys(pods).length) recipient.add(new Option("All configured tablets", "all"));
      recipient.value = prior === "all" && Object.keys(pods).length ? "all" : pods[prior] ? prior : "";
      mainButton.disabled = !Object.keys(pods).length;
    }
    function updatePods(list) {
      pods = Object.fromEntries(list.filter(p => p.tabletConfigured).map(p => [String(p.eid), p.name]));
      updateChoices();
      wireRows();
    }
    mainButton.disabled = true;
    window.addEventListener("spaces-updated", e => updatePods(e.detail));
    updateChoices();
    PRESETS.forEach(([text, label]) => preset.add(new Option(label, text)));
    preset.addEventListener("change", () => { if (preset.value) message.value = preset.value; });
    message.addEventListener("input", () => {
      if (message.value !== preset.value) preset.value = "";
    });

    function formatTime(value) {
      return new Date(value).toLocaleTimeString("en-US", {
        timeZone: window.dashboardConfig.timeZone, hour: "numeric", minute: "2-digit", second: "2-digit"
      });
    }

    let lastStatusKey = "";
    function render(data) {
      const items = data.pods || [];
      const key = JSON.stringify(items);
      if (key === lastStatusKey) return;
      lastStatusKey = key;
      status.replaceChildren();
      for (const item of items) {
        const div = document.createElement("div");
        div.className = "tablet-message-status-item";
        const heading = document.createElement("strong");
        heading.textContent = item.podName + ": " + (STATUS[item.status] || item.status);
        div.appendChild(heading);
        const details = [];
        if (item.sentAt) details.push("Sent " + formatTime(item.sentAt));
        if (item.displayedAt) details.push("Displayed " + formatTime(item.displayedAt));
        if (item.acknowledgedAt) details.push("Acknowledged " + formatTime(item.acknowledgedAt));
        if (item.status.startsWith("expired") && item.finishedAt) details.push("Expired " + formatTime(item.finishedAt));
        if (details.length) {
          const line = document.createElement("span");
          line.textContent = details.join(" · ");
          div.appendChild(line);
        }
        status.appendChild(div);
      }
      return items;
    }

    async function refreshStatus(generation) {
      if (!dialog.open || generation !== statusGeneration) return;
      let interval = 10000;
      try {
        const response = await fetch("/api/tablet-messages/status", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "Status unavailable.");
        if (dialog.open && generation === statusGeneration) {
          render(data);
          interval = data.pods.some(p => ["queued", "displayed"].includes(p.status)) ? 3000 : 10000;
        }
      } catch (error) {
        if (dialog.open && generation === statusGeneration) {
          lastStatusKey = "";
          status.textContent = "Status unavailable: " + error.message;
        }
      } finally {
        if (dialog.open && generation === statusGeneration)
          statusTimer = setTimeout(() => refreshStatus(generation), interval);
      }
    }
    function restartStatus() {
      clearTimeout(statusTimer);
      void refreshStatus(++statusGeneration);
    }

    function open(eid) {
      if (dialog.open) return;
      form.reset();
      recipient.value = eid === "all" && Object.keys(pods).length ? "all" : pods[eid] ? eid : "";
      feedback.textContent = "";
      status.textContent = "Loading status…";
      lastStatusKey = "";
      dialog.showModal();
      restartStatus();
    }
    mainButton.addEventListener("click", () => open("all"));
    byId("tablet-message-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => { ++statusGeneration; clearTimeout(statusTimer); });
    dialog.addEventListener("cancel", event => { if (pendingRequest) event.preventDefault(); });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (pendingRequest) return;
      pendingRequest = true;
      submit.disabled = true;
      byId("tablet-message-close").disabled = true;
      feedback.textContent = "Sending…";
      try {
        ++statusGeneration;
        clearTimeout(statusTimer);
        const response = await fetch("/api/tablet-messages/send", {
          method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipient: recipient.value, text: message.value,
            duration: Number(byId("tablet-message-duration").value),
            sound: byId("tablet-message-sound").checked,
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "Could not send message.");
        // Update the daily chime/message counter immediately after a successful
        // queue, using the same existing in-memory history endpoint.
        if (typeof refreshPodAlertHistory === "function") void refreshPodAlertHistory(true);
        render(data);
        feedback.textContent = "Message queued. Watch the status below for display and acknowledgment.";
      } catch (error) {
        feedback.textContent = error.message || "Could not send message.";
      } finally {
        pendingRequest = false;
        submit.disabled = false;
        byId("tablet-message-close").disabled = false;
        restartStatus();
      }
    });

    // Add a button beside each existing chime. Reattach after the existing
    // reservation table rebuilds; no changes to booking refresh logic.
    function wireRows() {
      rows.querySelectorAll(".alert-column").forEach(cell => {
        const eid = cell.dataset.eid;
        if (!pods[eid] || cell.querySelector(".btn-pod-message")) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn-tablet-message btn-pod-message";
        button.textContent = "Send Message";
        button.addEventListener("click", () => open(eid));
        cell.insertBefore(button, cell.querySelector(".pod-alert-history"));
      });
    }
    new MutationObserver(wireRows).observe(rows, { childList: true, subtree: true });
    wireRows();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
