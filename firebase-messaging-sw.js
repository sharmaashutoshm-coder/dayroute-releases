/*
 * DayRoute's push messages on the website (22 Nov 2026): "Priya shared “Buy school books” with you", even with
 * the site closed. The server function (functions/index.js) sends data-only messages; this worker shows them.
 * Clicking one opens (or focuses) DayRoute at that work (?open=<id>). Same Firebase web app as src/cloud.ts.
 */
importScripts("https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDVJ0cQ9lD31QAagFpFWHWVxktmZFwHjWQ",
  authDomain: "dayroute-fbbe1.firebaseapp.com",
  projectId: "dayroute-fbbe1",
  storageBucket: "dayroute-fbbe1.firebasestorage.app",
  messagingSenderId: "151834864263",
  appId: "1:151834864263:web:53aff923bee9668199e622",
});

firebase.messaging().onBackgroundMessage((payload) => {
  const d = payload.data || {};
  // an expense shared with this person (26 Nov 2026): "Ashutosh shared an expense with you", at once, even with the
  // site closed. Tapping it opens Track money, where the review popup is waiting.
  if (d.kind === "moneyShare" && d.shareId) {
    return self.registration.showNotification(d.title || "Expense shared with you", {
      body: d.body || "", tag: `dr-money-share-${d.shareId}`, icon: "icon-192.png", badge: "icon-192.png",
      data: { moneyShare: d.shareId },
    });
  }
  // a habit reminder that fell due (28 Nov 2026): the server's every-minute function pushes it, so a habit also
  // reminds with every tab closed. With a DayRoute window open the page rings its own popup the second it's due, so
  // there this does nothing — one ring per reminder, never two.
  if (d.kind === "habitReminder" && d.habitId) {
    return clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      if (wins.some((c) => c.url.startsWith(self.registration.scope))) return undefined;
      return self.registration.showNotification(d.title || "Habit reminder", {
        body: d.body || "Tap to tick it off in DayRoute", tag: `dr-habit-${d.habitId}`,
        icon: "icon-192.png", badge: "icon-192.png", data: { habit: d.habitId, at: d.at },
      });
    });
  }
  // a Plan work reminder that fell due (26 Nov 2026): the server's every-minute function pushes it, so it also rings
  // with the site closed. With a DayRoute window open the page rings its own popup and notification the second it's
  // due, so there this does nothing — one ring per reminder, never two.
  if (d.kind === "reminder" && d.workId) {
    return clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      if (wins.some((c) => c.url.startsWith(self.registration.scope))) return undefined;
      return self.registration.showNotification(d.title || "1 work to acknowledge", {
        body: "Tap to answer it in DayRoute", tag: `dr-reminder-${d.workId}`, icon: "icon-192.png",
        badge: "icon-192.png", data: { reminder: d.workId },
      });
    });
  }
  // a note or a whole money tracker shared with this person (6 Dec 2026): told at once, open or closed
  if ((d.kind === "noteShare" && d.noteId) || (d.kind === "trackerShare" && d.linkId) || ((d.kind === "accountShare" || d.kind === "accountEntry") && d.accountId)) {
    const note = d.kind === "noteShare";
    return self.registration.showNotification(d.title || (note ? "Note shared with you" : "Shared with you"), {
      body: d.body || "", tag: note ? `dr-note-share-${d.noteId}` : d.linkId ? `dr-tracker-share-${d.linkId}` : `dr-account-${d.accountId}-${d.entryId || "share"}`,
      icon: "icon-192.png", badge: "icon-192.png", data: { goto: note ? "notes" : "money" },
    });
  }
  if (d.kind !== "share" || !d.workId) return;
  // the same tag as the page's own notification for this work, so it never shows twice
  return self.registration.showNotification(d.title || "Shared with you", {
    body: d.body || "", tag: `dr-share-${d.workId}`, icon: "icon-192.png", badge: "icon-192.png", data: { workId: d.workId },
    // the two answers (23 Nov 2026), as in the app: Edit opens the work, Acknowledge puts it away
    actions: [{ action: "edit", title: "Edit" }, { action: "ack", title: "Acknowledge" }],
  });
});

/** A message to every open DayRoute window, without opening one */
async function tell(msg) {
  const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
  wins.forEach((c) => c.postMessage(msg));
}

self.addEventListener("notificationclick", (e) => {
  const data = e.notification.data || {};
  // a shared note opens Notes & lists, a shared tracker Track money (6 Dec 2026)
  if (data.goto) {
    e.notification.close();
    e.waitUntil((async () => {
      const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
      const here = wins.find((c) => c.url.startsWith(self.registration.scope));
      if (here) { here.postMessage({ goto: data.goto }); return here.focus(); }
      return clients.openWindow(new URL(`./?goto=${data.goto}`, self.registration.scope).href);
    })());
    return;
  }
  // an expense shared with you opens Track money, where it waits to be reviewed
  if (data.moneyShare) {
    e.notification.close();
    e.waitUntil((async () => {
      const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
      const here = wins.find((c) => c.url.startsWith(self.registration.scope));
      // the review popup is on every screen, so an open DayRoute only needs bringing forward
      if (here) return here.focus();
      return clients.openWindow(new URL("./#money", self.registration.scope).href);
    })());
    return;
  }
  // a habit reminder that came while the site was closed opens Create habit, where the popup is waiting; a site
  // that's already open is brought forward (28 Nov 2026)
  if (data.habit) {
    e.notification.close();
    e.waitUntil((async () => {
      const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
      const here = wins.find((c) => c.url.startsWith(self.registration.scope));
      if (here) return here.focus();
      return clients.openWindow(new URL("./#habits", self.registration.scope).href);
    })());
    return;
  }
  // a reminder that came while the site was closed opens that work, where it waits in the popup; a site that's
  // already open is told to open it too (27 Nov 2026: it only came forward, showing whatever page it was on)
  if (data.reminder) {
    e.notification.close();
    const url = new URL(`./?open=${encodeURIComponent(data.reminder)}`, self.registration.scope).href;
    e.waitUntil((async () => {
      const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
      const here = wins.find((c) => c.url.startsWith(self.registration.scope));
      if (here) { here.postMessage({ open: data.reminder }); return here.focus(); }
      return clients.openWindow(url);
    })());
    return;
  }
  const id = data.workId;
  e.notification.close();
  if (!id) return;
  // Acknowledge: the notification goes and the work leaves the "Shared with you" popup; DayRoute stays as it is
  if (e.action === "ack") { e.waitUntil(tell({ ack: id })); return; }
  // Edit opens the work for changing; a plain tap just opens it
  const edit = e.action === "edit";
  // a plain tap opens it with Acknowledge on it, the same answer the notification offered (11 Dec 2026)
  const url = new URL(`./?${edit ? "edit" : "share"}=${encodeURIComponent(id)}`, self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const here = wins.find((c) => c.url.startsWith(self.registration.scope));
    if (here) { here.postMessage(edit ? { open: id, edit: true } : { open: id, share: true }); return here.focus(); }
    return clients.openWindow(url);
  })());
});
