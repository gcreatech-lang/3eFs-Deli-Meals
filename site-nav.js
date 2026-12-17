document.documentElement.classList.remove("no-js");

const mainNav = document.querySelector(".main-nav");
const mobileMenuToggle = document.querySelector(".mobile-menu-toggle");
const navMenuDropdown = mainNav && mainNav.querySelector(".nav-menu-dropdown");
const navMenuTrigger = navMenuDropdown && navMenuDropdown.querySelector("summary");

if (mainNav && mobileMenuToggle) {
  function closeMobileMenu(restoreFocus = false) {
    mainNav.classList.remove("is-open");
    mobileMenuToggle.setAttribute("aria-expanded", "false");
    mobileMenuToggle.setAttribute("aria-label", "Open navigation");
    mainNav.querySelectorAll(".nav-menu-dropdown[open]").forEach(menu => {
      menu.open = false;
    });
    if (restoreFocus) mobileMenuToggle.focus();
  }

  mobileMenuToggle.addEventListener("click", () => {
    const open = mobileMenuToggle.getAttribute("aria-expanded") !== "true";
    mobileMenuToggle.setAttribute("aria-expanded", String(open));
    mobileMenuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    mainNav.classList.toggle("is-open", open);
  });

  mainNav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => closeMobileMenu());
  });

  document.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;

    if (
      mainNav.classList.contains("is-open") &&
      !mainNav.contains(event.target) &&
      !mobileMenuToggle.contains(event.target)
    ) {
      closeMobileMenu();
    }

    mainNav.querySelectorAll(".nav-menu-dropdown[open]").forEach(menu => {
      if (!menu.contains(event.target)) menu.open = false;
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;

    const openMenu = mainNav.querySelector(".nav-menu-dropdown[open]");
    if (openMenu) {
      openMenu.open = false;
      openMenu.querySelector("summary").focus();
    } else if (mainNav.classList.contains("is-open")) {
      closeMobileMenu(true);
    }
  });

  if (navMenuDropdown) {
    navMenuDropdown.addEventListener("focusout", event => {
      if (!navMenuDropdown.contains(event.relatedTarget) && !navMenuDropdown.matches(":hover")) {
        navMenuDropdown.open = false;
      }
    });

    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      navMenuDropdown.addEventListener("pointerenter", () => {
        navMenuDropdown.open = true;
      });

      navMenuDropdown.addEventListener("pointerleave", () => {
        if (!navMenuDropdown.contains(document.activeElement)) navMenuDropdown.open = false;
      });

      navMenuTrigger.addEventListener("click", event => {
        if (event.detail > 0 && navMenuDropdown.matches(":hover")) {
          event.preventDefault();
          navMenuDropdown.open = true;
        }
      });
    }
  }

  window.addEventListener("resize", () => {
    if (window.innerWidth > 760 && mainNav.classList.contains("is-open")) {
      closeMobileMenu();
    }
  });
}

const currentYear = document.getElementById("current-year");
if (currentYear) currentYear.textContent = String(new Date().getFullYear());

const reservationForm = document.getElementById("page-reservation-form");
if (reservationForm) {
  reservationForm.addEventListener("submit", event => {
    event.preventDefault();
    if (!reservationForm.reportValidity()) return;

    const formData = new FormData(reservationForm);
    const name = String(formData.get("name")).trim();
    const body = [
      `Name: ${name}`,
      `Email: ${formData.get("email")}`,
      `Date: ${formData.get("date")}`,
      `Time: ${formData.get("time")}`,
      `Guests: ${formData.get("guests")}`,
      `Special requests: ${String(formData.get("notes") || "").trim() || "None"}`
    ].join("\n");
    const subject = encodeURIComponent(`Reservation request from ${name}`);
    const status = document.getElementById("page-reservation-status");
    status.textContent = "Your email app is opening. Send the message to request a table; our team will reply to confirm.";
    window.location.href = `mailto:hello@3efsdelimeals.com?subject=${subject}&body=${encodeURIComponent(body)}`;
  });
}
