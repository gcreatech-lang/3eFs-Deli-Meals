/* ==========================================================================
   3eFs Deli Meals — Enhanced Application Script
   Features: Dark mode, favorites, enhanced cart, debounced search,
             keyboard shortcuts, form handling, reveal animations, PWA
   ========================================================================== */

document.documentElement.classList.remove("no-js");

/* ---------- DOM references ---------- */
const menuTabs = [...document.querySelectorAll(".menu-tab")];
const menuCards = [...document.querySelectorAll(".menu-card")];
const currencySelect = document.getElementById("currency-select");
const currencyStatus = document.getElementById("currency-status");
const searchToggle = document.querySelector(".search-toggle");
const searchField = document.querySelector(".menu-search");
const searchInput = document.getElementById("menu-search-input");
const searchClose = document.querySelector(".search-close");
const noResults = document.querySelector(".no-results");
const menuResults = document.querySelector(".menu-results");
const mobileMenuToggle = document.querySelector(".mobile-menu-toggle");
const mainNav = document.querySelector(".main-nav");
const bagButton = document.querySelector(".bag-button");
const drawer = document.querySelector(".cart-drawer");
const backdrop = document.querySelector(".drawer-backdrop");
const drawerClose = document.querySelector(".drawer-close");
const cartItems = document.querySelector(".cart-items");
const cartEmpty = document.querySelector(".cart-empty");
const cartFooter = document.querySelector(".cart-footer");
const toast = document.querySelector(".toast");
const themeToggle = document.querySelector(".theme-toggle");
const clearCartButton = document.getElementById("clear-cart-button");
const cartModeSwitch = document.getElementById("cart-mode-pickup");
const cartModeFee = document.getElementById("cart-mode-fee");
const cartModeFeeAmount = document.getElementById("cart-mode-fee-amount");
const cartSubtotalValue = document.getElementById("cart-subtotal-value");
const cartDeliveryFeeValue = document.getElementById("cart-delivery-fee-value");
const cartTotalValue = document.getElementById("cart-total-value");
const cartOrderNote = document.getElementById("cart-order-note");
const checkoutButton = document.querySelector(".checkout-button");
const reserveForm = document.getElementById("reserve-form");
const reserveDatePicker = document.getElementById("reserve-date-picker");
const reserveDateText = document.getElementById("reserve-date-text");
const reserveDateValue = document.getElementById("reserve-date");
const reserveCalendarControl = document.getElementById("calendar-date-control");
const reserveTypedDateControl = document.getElementById("typed-date-control");
const reserveDateError = document.getElementById("reserve-date-error");
const newsletterForm = document.getElementById("newsletter-form");
const currentYear = document.getElementById("current-year");
const heroCarousel = document.querySelector(".hero-visual");

if (currentYear) currentYear.textContent = String(new Date().getFullYear());

/* ---------- Configuration ---------- */
const CART_STORAGE_KEY = "3efs-cart";
const FAVORITES_STORAGE_KEY = "3efs-favorites";
const THEME_STORAGE_KEY = "3efs-theme";
const CURRENCY_STORAGE_KEY = "3efs-currency";
const CURRENCY_RATES_URL = "https://open.er-api.com/v6/latest/USD";
const BASE_CURRENCY = "USD";
const SUPPORTED_CURRENCIES = [
  "USD", "KES", "TZS", "UGX", "RWF", "EUR", "GBP", "CAD",
  "AUD", "NZD", "INR", "NGN", "ZAR", "AED"
];
const REGION_CURRENCIES = {
  KE: "KES", TZ: "TZS", UG: "UGX", RW: "RWF",
  US: "USD", CA: "CAD", GB: "GBP", AU: "AUD", NZ: "NZD",
  IN: "INR", NG: "NGN", ZA: "ZAR", AE: "AED",
  AT: "EUR", BE: "EUR", CY: "EUR", DE: "EUR", EE: "EUR",
  ES: "EUR", FI: "EUR", FR: "EUR", GR: "EUR", HR: "EUR",
  IE: "EUR", IT: "EUR", LT: "EUR", LU: "EUR", LV: "EUR",
  MT: "EUR", NL: "EUR", PT: "EUR", SI: "EUR", SK: "EUR"
};
const TIME_ZONE_CURRENCIES = {
  "Africa/Nairobi": "KES",
  "Africa/Dar_es_Salaam": "TZS",
  "Africa/Kampala": "UGX",
  "Africa/Kigali": "RWF",
  "Europe/London": "GBP",
  "Europe/Dublin": "EUR",
  "Europe/Paris": "EUR",
  "Europe/Berlin": "EUR",
  "Europe/Rome": "EUR",
  "Europe/Madrid": "EUR",
  "Europe/Amsterdam": "EUR",
  "Europe/Brussels": "EUR",
  "Europe/Vienna": "EUR",
  "Europe/Athens": "EUR",
  "Europe/Helsinki": "EUR",
  "America/Toronto": "CAD",
  "America/Vancouver": "CAD",
  "America/New_York": "USD",
  "America/Chicago": "USD",
  "America/Denver": "USD",
  "America/Los_Angeles": "USD",
  "Australia/Sydney": "AUD",
  "Australia/Melbourne": "AUD",
  "Pacific/Auckland": "NZD",
  "Asia/Kolkata": "INR",
  "Africa/Lagos": "NGN",
  "Africa/Johannesburg": "ZAR",
  "Asia/Dubai": "AED"
};
const WHATSAPP_PHONE = "254769481602";
const DELIVERY_FEE = 2.5;
const MAX_QUANTITY = 10;
const DEBOUNCE_MS = 250;
const TOAST_DURATION = 2200;

let cart = loadCart();
let favorites = loadFavorites();
let activeCategory = "all";
let activeCurrency = BASE_CURRENCY;
let exchangeRates = { [BASE_CURRENCY]: 1 };
let toastTimer;
let searchDebounceTimer;

drawer.inert = true;

/* ---------- Theme (dark mode) ---------- */
function getSystemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
    themeToggle.setAttribute("aria-pressed", "true");
    themeToggle.setAttribute("aria-label", "Switch to light mode");
  } else {
    document.documentElement.classList.remove("dark");
    themeToggle.setAttribute("aria-pressed", "false");
    themeToggle.setAttribute("aria-label", "Switch to dark mode");
  }
}

function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved) {
    applyTheme(saved);
  } else {
    applyTheme(getSystemTheme());
  }
}

themeToggle.addEventListener("click", () => {
  const isDark = document.documentElement.classList.contains("dark");
  const next = isDark ? "light" : "dark";
  localStorage.setItem(THEME_STORAGE_KEY, next);
  applyTheme(next);
});

/* ---------- Storage helpers ---------- */
function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter(item =>
      item &&
      typeof item.id === "string" &&
      typeof item.name === "string" &&
      Number.isFinite(item.price) &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0 &&
      item.quantity <= MAX_QUANTITY
    );
  } catch (error) {
    console.warn("Could not load the saved bag.", error);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch (error) {
    console.warn("Could not save the bag.", error);
  }
}

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.warn("Could not load favorites.", error);
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch (error) {
    console.warn("Could not save favorites.", error);
  }
}

function isFavorite(id) {
  return favorites.includes(id);
}

function toggleFavorite(id) {
  if (isFavorite(id)) {
    favorites = favorites.filter(favId => favId !== id);
  } else {
    favorites.push(id);
  }
  saveFavorites();
  updateFavoriteButtons();
}

/* ---------- Money formatting ---------- */
function money(value) {
  const rate = exchangeRates[activeCurrency];
  if (!Number.isFinite(rate)) {
    throw new Error(`No exchange rate is available for ${activeCurrency}.`);
  }
  return new Intl.NumberFormat(navigator.language, {
    style: "currency",
    currency: activeCurrency
  }).format(value * rate);
}

function renderMenuPrices() {
  for (const card of menuCards) {
    const price = Number(card.querySelector(".add-button").dataset.price);
    card.querySelector(".card-info > strong").textContent = money(price);
  }
}

function getAutomaticCurrency() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (TIME_ZONE_CURRENCIES[timeZone]) {
    return { code: TIME_ZONE_CURRENCIES[timeZone], source: "browser time zone" };
  }

  if (typeof Intl.Locale === "function") {
    const region = new Intl.Locale(navigator.language).region;
    if (REGION_CURRENCIES[region]) {
      return { code: REGION_CURRENCIES[region], source: "browser region" };
    }
  }

  return { code: "KES", source: "shop location" };
}

function loadSavedCurrency() {
  try {
    const savedCurrency = localStorage.getItem(CURRENCY_STORAGE_KEY);
    return SUPPORTED_CURRENCIES.includes(savedCurrency) ? savedCurrency : null;
  } catch (error) {
    console.warn("Could not read the saved currency preference.", error);
    return null;
  }
}

function saveCurrencyPreference(selection) {
  try {
    if (selection === "auto") {
      localStorage.removeItem(CURRENCY_STORAGE_KEY);
    } else {
      localStorage.setItem(CURRENCY_STORAGE_KEY, selection);
    }
    return true;
  } catch (error) {
    console.warn("Could not save the currency preference.", error);
    return false;
  }
}

function applyCurrencySelection(selection, persist) {
  const automaticCurrency = getAutomaticCurrency();
  activeCurrency = selection === "auto" ? automaticCurrency.code : selection;
  renderMenuPrices();
  renderCart();

  const selectionDescription = selection === "auto"
    ? `Automatic: ${activeCurrency} from your ${automaticCurrency.source}`
    : `Manual: ${activeCurrency}`;
  currencyStatus.textContent = `${selectionDescription}. Menu prices and order totals are converted from USD.`;

  if (persist && !saveCurrencyPreference(selection)) {
    currencyStatus.textContent += " This choice could not be saved on this device.";
  }
}

async function fetchCurrencyRates() {
  const response = await fetch(CURRENCY_RATES_URL);
  if (!response.ok) {
    throw new Error(`Exchange-rate service returned HTTP ${response.status}.`);
  }

  const data = await response.json();
  if (data.result !== "success" || data.base_code !== BASE_CURRENCY || !data.rates) {
    throw new Error("Exchange-rate service returned an invalid USD rate set.");
  }

  const rates = { [BASE_CURRENCY]: 1 };
  for (const currency of SUPPORTED_CURRENCIES) {
    const rate = data.rates[currency];
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
      throw new Error(`Exchange-rate service did not provide a valid ${currency} rate.`);
    }
    rates[currency] = rate;
  }
  return rates;
}

async function initCurrency() {
  const savedCurrency = loadSavedCurrency();
  const selection = savedCurrency || "auto";
  renderMenuPrices();
  currencySelect.value = selection;

  try {
    exchangeRates = await fetchCurrencyRates();
  } catch (error) {
    console.warn("Could not load exchange rates; keeping menu prices in USD.", error);
    activeCurrency = BASE_CURRENCY;
    exchangeRates = { [BASE_CURRENCY]: 1 };
    currencySelect.value = BASE_CURRENCY;
    currencySelect.disabled = false;
    for (const option of currencySelect.options) {
      option.disabled = option.value !== BASE_CURRENCY;
    }
    renderMenuPrices();
    renderCart();
    currencyStatus.textContent = "Live exchange rates are unavailable; prices remain in USD.";
    return;
  }

  currencySelect.disabled = false;
  applyCurrencySelection(selection, false);
  currencySelect.addEventListener("change", () => {
    applyCurrencySelection(currencySelect.value, true);
  });
}

/* ---------- XSS escaping ---------- */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

/* ---------- Toast ---------- */
function showToast(message, duration = TOAST_DURATION) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), duration);
}

/* ---------- Cart rendering ---------- */
function renderCart() {
  const count = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const isDelivery = cartModeSwitch.checked;
  const deliveryFee = isDelivery && count > 0 ? DELIVERY_FEE : 0;
  const total = subtotal + deliveryFee;

  document.querySelector(".bag-count").textContent = count;
  document.querySelector(".drawer-count").textContent = `(${count})`;
  bagButton.setAttribute(
    "aria-label",
    `Open your bag, ${count} ${count === 1 ? "item" : "items"}`
  );
  bagButton.setAttribute("aria-expanded", drawer.classList.contains("is-open"));

  cartItems.innerHTML = cart.map(item => {
    return `
      <article class="cart-line" data-id="${escapeHtml(item.id)}">
        <div class="cart-line-thumb" aria-hidden="true">
          <img src="${escapeHtml(item.image || "")}" alt="" loading="lazy" width="48" height="48">
        </div>
        <div class="cart-line-content">
          <h3>${escapeHtml(item.name)}</h3>
          <p>${money(item.price)} each</p>
          <div class="line-controls">
            <button type="button" data-action="decrease" data-id="${escapeHtml(item.id)}" aria-label="Remove one ${escapeHtml(item.name)}">&#8722;</button>
            <span>${item.quantity}</span>
            <button type="button" data-action="increase" data-id="${escapeHtml(item.id)}" aria-label="Add one ${escapeHtml(item.name)}">+</button>
            <button type="button" data-action="remove" data-id="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.name)} from bag">&#215;</button>
          </div>
        </div>
        <strong class="line-price">${money(item.price * item.quantity)}</strong>
      </article>
    `;
  }).join("");

  cartEmpty.hidden = count > 0;
  cartFooter.hidden = count === 0;

  cartSubtotalValue.textContent = money(subtotal);
  cartDeliveryFeeValue.textContent = money(deliveryFee);
  cartTotalValue.textContent = money(total);

  cartModeFee.hidden = !isDelivery || count === 0;
  cartModeFeeAmount.textContent = money(deliveryFee);
  cartOrderNote.textContent = isDelivery
    ? "Your order opens in WhatsApp. Include your delivery address and we’ll confirm availability."
    : "Your order opens in WhatsApp, ready to send as a pickup request.";

  const orderLines = cart.map(item => {
    const name = item.name.replace(/[\r\n]+/g, " ");
    return `${item.quantity} x ${name} — ${money(item.price)} each (${money(item.price * item.quantity)})`;
  });
  const orderMessage = [
    "Hello 3eFs Deli Meals, I’d like to place an order:",
    "",
    ...orderLines,
    "",
    `Subtotal: ${money(subtotal)}`,
    ...(isDelivery ? [`Delivery fee: ${money(deliveryFee)}`] : []),
    `Total: ${money(total)}`,
    `Order type: ${isDelivery ? "Delivery" : "Pickup"}`,
    "",
    isDelivery
      ? "Please confirm delivery availability and timing."
      : "Please confirm when my pickup order will be ready."
  ].join("\n");
  checkoutButton.href = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(orderMessage)}`;

  clearCartButton.hidden = count === 0;

  saveCart();
}

/* ---------- Favorites button updates ---------- */
function updateFavoriteButtons() {
  document.querySelectorAll(".favorite-button").forEach(button => {
    const id = button.dataset.id;
    const active = isFavorite(id);
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("is-active", active);
  });
}

/* ---------- Menu filtering ---------- */
function debounce(func, wait) {
  return function (...args) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => func.apply(this, args), wait);
  };
}

function filterMenu() {
  const query = searchInput.value.trim().toLowerCase();
  let visibleCount = 0;
  for (const card of menuCards) {
    const matchesCategory = activeCategory === "all" || card.dataset.category === activeCategory;
    const searchableText = `${card.dataset.name} ${card.querySelector("h3").textContent} ${card.querySelector(".card-info p").textContent}`.toLowerCase();
    const matchesSearch = !query || searchableText.includes(query);
    const shouldShow = matchesCategory && matchesSearch;
    card.hidden = !shouldShow;
    if (shouldShow) {
      card.classList.add("is-visible");
      visibleCount++;
    }
  }
  noResults.hidden = visibleCount > 0;
  menuResults.textContent = query
    ? `${visibleCount} ${visibleCount === 1 ? "item" : "items"} found for “${searchInput.value.trim()}”.`
    : `${visibleCount} ${visibleCount === 1 ? "item" : "items"} shown${activeCategory === "all" ? "." : ` in ${activeCategory}.`}`;
}

const debouncedFilterMenu = debounce(filterMenu, DEBOUNCE_MS);

/* ---------- Event: menu tabs ---------- */
function activateMenuCategory(category) {
  const selectedTab = menuTabs.find(tab => tab.dataset.category === category);
  if (!selectedTab) return;

  activeCategory = category;
  menuTabs.forEach(tab => {
    const selected = tab === selectedTab;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-pressed", String(selected));
  });
  filterMenu();
}

menuTabs.forEach(tab => {
  tab.addEventListener("click", () => activateMenuCategory(tab.dataset.category));
});

document.querySelectorAll('a[data-menu-category]').forEach(link => {
  link.addEventListener("click", () => {
    searchInput.value = "";
    searchField.hidden = true;
    searchToggle.setAttribute("aria-expanded", "false");
    activateMenuCategory(link.dataset.menuCategory);
  });
});

/* ---------- Event: search ---------- */
searchToggle.addEventListener("click", () => {
  searchField.hidden = false;
  searchToggle.setAttribute("aria-expanded", "true");
  searchInput.focus();
});

searchInput.addEventListener("input", () => {
  if (searchInput.value.trim()) {
    activeCategory = "all";
    menuTabs.forEach(tab => {
      const selected = tab.dataset.category === activeCategory;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });
  }
  debouncedFilterMenu();
});

searchClose.addEventListener("click", () => {
  searchInput.value = "";
  searchField.hidden = true;
  searchToggle.setAttribute("aria-expanded", "false");
  filterMenu();
  searchToggle.focus();
});

searchInput.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    searchClose.click();
  }
});

/* ---------- Event: add to cart ---------- */
document.querySelectorAll(".add-button").forEach(button => {
  button.addEventListener("click", () => {
    const item = {
      id: button.dataset.id,
      name: button.dataset.name,
      price: Number(button.dataset.price),
      image: button.dataset.image || ""
    };
    const existing = cart.find(entry => entry.id === item.id);
    if (existing) {
      if (existing.quantity >= MAX_QUANTITY) {
        showToast(`Maximum quantity (${MAX_QUANTITY}) reached for ${item.name}`);
        return;
      }
      existing.quantity++;
    } else {
      cart.push({ ...item, quantity: 1 });
    }
    renderCart();
    showToast(`${item.name} added to your bag`);
  });
});

/* ---------- Event: cart controls (delegated) ---------- */
cartItems.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const item = cart.find(entry => entry.id === button.dataset.id);
  if (!item) return;

  if (button.dataset.action === "increase") {
    if (item.quantity >= MAX_QUANTITY) {
      showToast(`Maximum quantity (${MAX_QUANTITY}) reached for ${item.name}`);
      return;
    }
    item.quantity++;
  } else if (button.dataset.action === "decrease") {
    item.quantity--;
  } else if (button.dataset.action === "remove") {
    cart = cart.filter(entry => entry.id !== item.id);
    showToast(`${item.name} removed from your bag`);
  }

  cart = cart.filter(entry => entry.quantity > 0);
  renderCart();
});

/* ---------- Event: clear cart ---------- */
clearCartButton.addEventListener("click", () => {
  if (cart.length === 0) return;
  cart = [];
  renderCart();
  showToast("Your bag has been cleared");
});

/* ---------- Event: favorites ---------- */
document.querySelectorAll(".favorite-button").forEach(button => {
  button.addEventListener("click", () => {
    const id = button.dataset.id;
    toggleFavorite(id);
    const name = button.closest(".menu-card").querySelector("h3").textContent;
    showToast(isFavorite(id) ? `${name} added to favorites` : `${name} removed from favorites`);
  });
});

/* ---------- Event: delivery/pickup toggle ---------- */
cartModeSwitch.addEventListener("change", () => {
  renderCart();
  showToast(cartModeSwitch.checked ? "Delivery mode selected" : "Pickup mode selected");
});

/* ---------- Drawer open/close ---------- */
function setDrawerOpen(open) {
  drawer.classList.toggle("is-open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  drawer.inert = !open;
  backdrop.hidden = !open;
  document.body.classList.toggle("drawer-open", open);
  bagButton.setAttribute("aria-expanded", String(open));
  if (open) drawerClose.focus();
  else bagButton.focus();
}

bagButton.addEventListener("click", () => setDrawerOpen(true));
document.querySelectorAll("[data-open-bag]").forEach(button => {
  button.addEventListener("click", () => setDrawerOpen(true));
});
drawerClose.addEventListener("click", () => setDrawerOpen(false));
backdrop.addEventListener("click", () => setDrawerOpen(false));

/* ---------- Keyboard shortcuts ---------- */
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && drawer.classList.contains("is-open")) {
    setDrawerOpen(false);
    return;
  }
  if (event.key === "Escape") {
    const openMenu = mainNav.querySelector(".nav-menu-dropdown[open]");
    if (openMenu) {
      openMenu.open = false;
      openMenu.querySelector("summary").focus();
      return;
    }
    if (mainNav.classList.contains("is-open")) {
      closeMobileMenu(true);
      return;
    }
  }
  if (event.key === "b" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
      setDrawerOpen(true);
    }
  }
  if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
      event.preventDefault();
      searchField.hidden = false;
      searchToggle.setAttribute("aria-expanded", "true");
      searchInput.focus();
    }
  }

  if (event.key === "Tab" && drawer.classList.contains("is-open")) {
    const focusable = [...drawer.querySelectorAll("button:not([disabled]), a[href], input:not([disabled])")]
      .filter(element => element.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!drawer.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

/* ---------- Mobile menu ---------- */
function closeMobileMenu(restoreFocus = false) {
  mainNav.classList.remove("is-open");
  mobileMenuToggle.setAttribute("aria-expanded", "false");
  mobileMenuToggle.setAttribute("aria-label", "Open navigation");
  mainNav.querySelectorAll(".nav-menu-dropdown[open]").forEach(menu => {
    menu.open = false;
  });
  if (restoreFocus) mobileMenuToggle.focus();
}

const navMenuDropdown = mainNav.querySelector(".nav-menu-dropdown");
const navMenuTrigger = navMenuDropdown.querySelector("summary");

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

window.addEventListener("resize", () => {
  if (window.innerWidth > 760 && mainNav.classList.contains("is-open")) {
    closeMobileMenu();
  }
});

const navigationSections = [...document.querySelectorAll(".main-nav [data-nav-section]")];
if (navigationSections.length && "IntersectionObserver" in window) {
  const navigationObserver = new IntersectionObserver(entries => {
    const activeEntry = entries
      .filter(entry => entry.isIntersecting)
      .sort((first, second) => first.boundingClientRect.top - second.boundingClientRect.top)
      .pop();
    if (!activeEntry) return;

    navigationSections.forEach(sectionLink => {
      const current = sectionLink.dataset.navSection === activeEntry.target.id;
      const indicator = sectionLink.matches("details")
        ? sectionLink.querySelector("summary")
        : sectionLink;
      if (current) indicator.setAttribute("aria-current", "location");
      else indicator.removeAttribute("aria-current");
    });
  }, { rootMargin: "-18% 0px -70% 0px" });

  navigationSections.forEach(sectionLink => {
    const section = document.getElementById(sectionLink.dataset.navSection);
    if (section) navigationObserver.observe(section);
  });
}

/* ---------- Forms ---------- */
function parseReservationDate(value) {
  const match = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return "";

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    year < 1000 || year > 9999 ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return "";
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

let activeReservationDateMode = "calendar";

function updateReservationDateMode() {
  const mode = document.querySelector('input[name="date-entry-mode"]:checked').value;
  const isTyped = mode === "typed";

  if (mode !== activeReservationDateMode) {
    const currentDate = activeReservationDateMode === "typed"
      ? parseReservationDate(reserveDateText.value)
      : reserveDatePicker.value;
    if (isTyped) {
      const [year, month, day] = currentDate ? currentDate.split("-") : ["", "", ""];
      reserveDateText.value = currentDate ? `${day}/${month}/${year}` : "";
    } else {
      reserveDatePicker.value = currentDate;
    }
    activeReservationDateMode = mode;
  }

  reserveCalendarControl.hidden = isTyped;
  reserveDatePicker.disabled = isTyped;
  reserveDatePicker.required = !isTyped;
  reserveTypedDateControl.hidden = !isTyped;
  reserveDateText.disabled = !isTyped;
  reserveDateText.required = isTyped;
  reserveDateValue.value = isTyped
    ? parseReservationDate(reserveDateText.value)
    : reserveDatePicker.value;
  reserveDateError.textContent = "";
}

document.querySelectorAll('input[name="date-entry-mode"]').forEach(radio => {
  radio.addEventListener("change", updateReservationDateMode);
});
reserveDatePicker.addEventListener("input", () => {
  reserveDateValue.value = reserveDatePicker.value;
  reserveDateError.textContent = "";
});
reserveDateText.addEventListener("input", () => {
  reserveDateValue.value = parseReservationDate(reserveDateText.value);
  if (reserveDateValue.value) reserveDateError.textContent = "";
});
updateReservationDateMode();

function setupReservationRequest() {
  if (!reserveForm) return;

  function clearErrors() {
    reserveForm.querySelectorAll(".error-message").forEach(el => el.textContent = "");
  }

  function showFieldError(fieldId, message) {
    const el = document.getElementById(fieldId);
    if (el) el.textContent = message;
  }

  reserveForm.addEventListener("submit", event => {
    event.preventDefault();
    clearErrors();

    const formData = new FormData(reserveForm);
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const date = String(formData.get("date") || "");
    const time = String(formData.get("time") || "");
    const guests = String(formData.get("guests") || "");
    const message = String(formData.get("message") || "").trim();
    let valid = true;

    if (name.length < 2) {
      showFieldError("reserve-name-error", "Please enter your name (at least 2 characters).");
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFieldError("reserve-email-error", "Please enter a valid email address.");
      valid = false;
    }
    if (
      formData.get("date-entry-mode") === "typed" &&
      !parseReservationDate(reserveDateText.value)
    ) {
      showFieldError("reserve-date-error", "Enter a real date in DD/MM/YYYY format.");
      valid = false;
    } else if (!date) {
      showFieldError("reserve-date-error", "Please choose or enter a reservation date.");
      valid = false;
    }
    if (!time || time < "11:00" || time > "22:00") {
      showFieldError("reserve-time-error", "Choose a time between 11:00 and 22:00.");
      valid = false;
    }
    if (!guests) {
      showFieldError("reserve-guests-error", "Please choose the number of guests.");
      valid = false;
    }
    if (!valid) return;

    const subject = encodeURIComponent(`Reservation request from ${name}`);
    const body = encodeURIComponent([
      `Name: ${name}`,
      `Email: ${email}`,
      `Date: ${date}`,
      `Time: ${time}`,
      `Guests: ${guests}`,
      `Special requests: ${message || "None"}`
    ].join("\n"));
    showToast("Your email app is opening. Send the message to request a table.");
    window.location.href = `mailto:hello@3efsdelimeals.com?subject=${subject}&body=${body}`;
  });
}

setupReservationRequest();

function setupNewsletterRequest() {
  const emailInput = document.getElementById("newsletter-email");
  const emailError = document.getElementById("newsletter-email-error");
  if (!newsletterForm || !emailInput || !emailError) return;

  newsletterForm.addEventListener("submit", event => {
    event.preventDefault();
    const email = emailInput.value.trim();
    emailError.textContent = "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailError.textContent = email
        ? "Please enter a valid email address."
        : "Please enter your email address.";
      emailInput.focus();
      return;
    }

    const subject = encodeURIComponent("3eFs Deli Meals email updates");
    const body = encodeURIComponent(`Please add ${email} to the 3eFs Deli Meals updates list.`);
    showToast("Your email app is opening. Send the message to request updates.");
    window.location.href = `mailto:hello@3efsdelimeals.com?subject=${subject}&body=${body}`;
  });
}

setupNewsletterRequest();

/* ---------- Hero food carousel ---------- */
function initHeroCarousel() {
  if (!heroCarousel) return;

  const slides = [...heroCarousel.querySelectorAll(".hero-slide")];
  const indicators = [...heroCarousel.querySelectorAll(".hero-carousel-indicator")];
  const controls = heroCarousel.querySelector(".hero-carousel-controls");
  const rotationToggle = heroCarousel.querySelector(".hero-carousel-toggle");
  const caption = heroCarousel.querySelector(".hero-image-caption");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (slides.length < 2 || indicators.length !== slides.length) return;

  controls.hidden = false;
  let activeIndex = Math.max(0, slides.findIndex(slide => slide.classList.contains("is-active")));
  let rotationPaused = false;
  let pointerInside = false;
  let focusInside = false;
  let rotationTimer;

  function showSlide(index) {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === activeIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
      indicators[slideIndex].classList.toggle("is-active", active);
      if (active) indicators[slideIndex].setAttribute("aria-current", "true");
      else indicators[slideIndex].removeAttribute("aria-current");
    });
    [slides[activeIndex], slides[(activeIndex + 1) % slides.length]].forEach(slide => {
      const image = slide.querySelector("img");
      if (!image.hasAttribute("src")) image.src = image.dataset.src;
    });
    caption.textContent = slides[activeIndex].dataset.caption;
  }

  function updateRotation() {
    clearInterval(rotationTimer);
    rotationToggle.hidden = reducedMotion.matches;
    if (!reducedMotion.matches && !rotationPaused && !pointerInside && !focusInside) {
      rotationTimer = setInterval(() => showSlide(activeIndex + 1), 6000);
    }
  }

  function navigateTo(index) {
    showSlide(index);
    updateRotation();
  }

  controls.addEventListener("click", event => {
    const button = event.target.closest("button[data-carousel-action], button[data-slide]");
    if (!button) return;

    if (button.dataset.carouselAction === "previous") {
      navigateTo(activeIndex - 1);
    } else if (button.dataset.carouselAction === "next") {
      navigateTo(activeIndex + 1);
    } else if (button.dataset.carouselAction === "toggle") {
      rotationPaused = !rotationPaused;
      rotationToggle.setAttribute("aria-pressed", String(rotationPaused));
      rotationToggle.setAttribute(
        "aria-label",
        rotationPaused ? "Resume automatic slide rotation" : "Pause automatic slide rotation"
      );
      rotationToggle.textContent = rotationPaused ? "▶" : "Ⅱ";
      updateRotation();
    } else if (button.dataset.slide !== undefined) {
      navigateTo(Number(button.dataset.slide));
    }
  });

  heroCarousel.addEventListener("mouseenter", () => {
    pointerInside = true;
    updateRotation();
  });
  heroCarousel.addEventListener("mouseleave", () => {
    pointerInside = false;
    updateRotation();
  });
  heroCarousel.addEventListener("focusin", () => {
    focusInside = true;
    updateRotation();
  });
  heroCarousel.addEventListener("focusout", event => {
    if (!heroCarousel.contains(event.relatedTarget)) {
      focusInside = false;
      updateRotation();
    }
  });
  reducedMotion.addEventListener("change", updateRotation);

  showSlide(activeIndex);
  updateRotation();
}

initHeroCarousel();

/* ---------- Reveal animations (Intersection Observer) ---------- */
function isElementInViewport(el) {
  const rect = el.getBoundingClientRect();
  return (
    rect.top < window.innerHeight && rect.bottom > 0 &&
    rect.left < window.innerWidth && rect.right > 0
  );
}

function initRevealAnimations() {
  const reveals = document.querySelectorAll(".reveal");

  if (!("IntersectionObserver" in window)) {
    reveals.forEach(el => el.classList.add("is-visible"));
    return;
  }

  reveals.forEach(el => {
    if (isElementInViewport(el)) {
      el.classList.add("is-visible");
    }
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: "0px 0px 200px 0px" });

  reveals.forEach(el => {
    if (!el.classList.contains("is-visible")) {
      observer.observe(el);
    }
  });
}

initRevealAnimations();

/* ---------- Service worker (PWA) ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js")
      .then(registration => {
        console.log("Service Worker registered:", registration.scope);
      })
      .catch(error => {
        console.warn("Service Worker registration failed:", error);
      });
  });
}

/* ---------- Initialize ---------- */
initTheme();
filterMenu();
renderCart();
updateFavoriteButtons();
initCurrency();

checkoutButton.addEventListener("click", async event => {
  const client = window.deliSupabase;
  if (!client || cart.length === 0) return;

  event.preventDefault();
  const whatsappUrl = checkoutButton.href;
  const checkoutWindow = window.open("about:blank", "_blank");
  if (!checkoutWindow) {
    showToast("Allow pop-ups to continue to WhatsApp checkout.");
    return;
  }
  checkoutWindow.opener = null;

  let user;
  try {
    const { data, error } = await client.auth.getUser();
    if (error) throw new Error(error.message);
    user = data.user;
  } catch (error) {
    console.error("Could not verify the customer session:", error);
    showToast("Could not verify your account. Opening WhatsApp; this order will not be saved to account history.");
    checkoutWindow.location.href = whatsappUrl;
    return;
  }

  if (!user) {
    checkoutWindow.location.href = whatsappUrl;
    return;
  }

  try {
    const { data: orderId, error } = await client.rpc("place_order", {
      p_order_type: cartModeSwitch.checked ? "delivery" : "pickup",
      p_items: cart.map(item => ({ id: item.id, quantity: item.quantity }))
    });
    if (error) throw new Error(error.message);

    const orderUrl = new URL(whatsappUrl);
    const message = orderUrl.searchParams.get("text") || "";
    orderUrl.searchParams.set("text", `${message}\nAccount order reference: ${orderId}`);
    checkoutWindow.location.href = orderUrl.href;
    showToast("Order saved to your account history. Opening WhatsApp to confirm with 3eFs.");
  } catch (error) {
    console.error("Could not save the order to account history:", error);
    showToast("Order history could not be saved. Opening WhatsApp; your account history will not include this order.");
    checkoutWindow.location.href = whatsappUrl;
  }
});



