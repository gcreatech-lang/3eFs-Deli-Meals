(() => {
  const noticeKey = "3efs-cookie-notice-acknowledged";
  let noticeAcknowledged = false;

  try {
    noticeAcknowledged = window.localStorage.getItem(noticeKey) === "true";
  } catch (error) {
    console.warn("Could not read the cookie notice preference.", error);
  }

  if (noticeAcknowledged) return;

  const notice = document.createElement("aside");
  notice.className = "cookie-notice";
  notice.setAttribute("role", "region");
  notice.setAttribute("aria-label", "Cookie and storage notice");

  const copy = document.createElement("p");
  copy.textContent = "We use essential browser storage for your bag, favourites, preferences, and account session. We do not use advertising or analytics cookies.";

  const actions = document.createElement("div");
  actions.className = "cookie-notice-actions";

  const detailsLink = document.createElement("a");
  detailsLink.href = "cookies.html";
  detailsLink.textContent = "Cookie details";

  const dismissButton = document.createElement("button");
  dismissButton.type = "button";
  dismissButton.className = "button button-dark";
  dismissButton.textContent = "Got it";
  dismissButton.addEventListener("click", () => {
    try {
      window.localStorage.setItem(noticeKey, "true");
      notice.remove();
    } catch (error) {
      console.error("Could not save the cookie notice preference.", error);
      status.textContent = "Your preference could not be saved, so this notice may appear again.";
    }
  });

  const status = document.createElement("p");
  status.className = "cookie-notice-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  actions.append(detailsLink, dismissButton);
  notice.append(copy, actions, status);
  document.body.append(notice);
})();
