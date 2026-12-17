document.documentElement.classList.remove("no-js");

const deliSupabase = window.deliSupabase;
const dashboardStatus = document.getElementById("customer-dashboard-status");
const profileStatus = document.getElementById("profile-status");
const reservationStatus = document.getElementById("customer-reservation-status");
const customerForms = document.querySelectorAll("#profile-form, #favorite-form, #customer-reservation-form");
const favoriteStatus = document.createElement("p");
favoriteStatus.className = "dashboard-status";
favoriteStatus.setAttribute("role", "status");
favoriteStatus.setAttribute("aria-live", "polite");
document.getElementById("favorite-form").after(favoriteStatus);

let currentUser = null;
let currentProfile = null;

customerForms.forEach(form => {
  form.querySelectorAll("button, input, select, textarea").forEach(control => {
    control.disabled = true;
  });
});

function showStatus(element, message) {
  element.textContent = message;
}

function addText(parent, tagName, text, className) {
  const element = document.createElement(tagName);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

function moneyUsd(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value));
}

function dateLabel(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(`${value}T00:00:00`));
}

function emptyList(container, message) {
  container.replaceChildren();
  addText(container, "p", message, "dashboard-empty");
}

async function loadCustomerRecords() {
  const [menuResult, favoritesResult, ordersResult, reservationsResult] = await Promise.all([
    deliSupabase.from("menu_items").select("id,name,category,price_usd").eq("is_available", true).order("sort_order"),
    deliSupabase.from("favorites").select("menu_item_id,menu_items(id,name,category,price_usd)").eq("user_id", currentUser.id).order("created_at", { ascending: false }),
    deliSupabase.from("orders").select("id,order_type,status,subtotal_usd,delivery_fee_usd,total_usd,created_at,order_items(item_name,quantity,unit_price_usd)").eq("user_id", currentUser.id).order("created_at", { ascending: false }).limit(25),
    deliSupabase.from("reservations").select("id,reservation_date,requested_time,guest_count,notes,status,created_at").eq("user_id", currentUser.id).order("created_at", { ascending: false }).limit(25)
  ]);
  const failed = [menuResult, favoritesResult, ordersResult, reservationsResult].find(result => result.error);
  if (failed) {
    throw new Error(`Your account activity could not be loaded: ${failed.error.message}`);
  }

  const select = document.getElementById("favorite-menu-item");
  select.replaceChildren(new Option("Choose an available menu item", ""));
  menuResult.data.forEach(item => {
    select.add(new Option(`${item.name} — ${moneyUsd(item.price_usd)}`, item.id));
  });

  const favoritesList = document.getElementById("favorites-list");
  favoritesList.replaceChildren();
  if (!favoritesResult.data.length) {
    emptyList(favoritesList, "Your saved menu items will appear here.");
  } else {
    favoritesResult.data.forEach(row => {
      const item = Array.isArray(row.menu_items) ? row.menu_items[0] : row.menu_items;
      if (!item) return;
      const card = document.createElement("article");
      card.className = "dashboard-list-card";
      addText(card, "h3", item.name);
      addText(card, "p", `${item.category} · ${moneyUsd(item.price_usd)}`);
      const removeButton = addText(card, "button", "Remove", "button button-outline");
      removeButton.type = "button";
      removeButton.dataset.favoriteRemove = row.menu_item_id;
      favoritesList.append(card);
    });
  }

  const ordersList = document.getElementById("orders-list");
  ordersList.replaceChildren();
  if (!ordersResult.data.length) {
    emptyList(ordersList, "No saved orders yet. Signed-in checkout orders will appear here.");
  } else {
    ordersResult.data.forEach(order => {
      const card = document.createElement("article");
      card.className = "dashboard-list-card";
      const orderDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.created_at));
      addText(card, "h3", `${moneyUsd(order.total_usd)} · ${order.order_type}`);
      addText(card, "p", `${orderDate} · ${order.status} · ${order.order_type}`);
      const lines = (order.order_items || []).map(item => `${item.quantity} × ${item.item_name}`).join(", ");
      addText(card, "p", lines || "Order details unavailable.");
      ordersList.append(card);
    });
  }

  const reservationsList = document.getElementById("reservations-list");
  reservationsList.replaceChildren();
  if (!reservationsResult.data.length) {
    emptyList(reservationsList, "Your reservation requests will appear here.");
  } else {
    reservationsResult.data.forEach(reservation => {
      const card = document.createElement("article");
      card.className = "dashboard-list-card";
      addText(card, "h3", `${dateLabel(reservation.reservation_date)} · ${reservation.requested_time.slice(0, 5)}`);
      addText(card, "p", `${reservation.guest_count} ${reservation.guest_count === 1 ? "guest" : "guests"} · ${reservation.status}`);
      if (reservation.notes) addText(card, "p", reservation.notes);
      reservationsList.append(card);
    });
  }
}

async function initializeCustomerDashboard() {
  if (!deliSupabase) {
    showStatus(dashboardStatus, window.deliSupabaseError || "Account services are not configured.");
    document.querySelectorAll(".dashboard-main button, .dashboard-main input, .dashboard-main select, .dashboard-main textarea").forEach(control => {
      control.disabled = true;
    });
    return;
  }

  const { data, error } = await deliSupabase.auth.getUser();
  if (error) {
    showStatus(dashboardStatus, `Your sign-in could not be checked: ${error.message}`);
    return;
  }
  if (!data.user) {
    window.location.replace("account.html");
    return;
  }
  currentUser = data.user;

  const { data: profile, error: profileError } = await deliSupabase
    .from("profiles")
    .select("display_name,phone,role")
    .eq("id", currentUser.id)
    .single();
  if (profileError) {
    showStatus(dashboardStatus, `Your profile could not be loaded: ${profileError.message}`);
    return;
  }
  if (profile.role === "super_admin") {
    window.location.replace("admin-dashboard.html");
    return;
  }
  if (profile.role !== "customer") {
    showStatus(dashboardStatus, "This account does not have customer dashboard access.");
    return;
  }
  currentProfile = profile;
  document.getElementById("customer-name").textContent = profile.display_name || "friend";
  document.getElementById("customer-email").textContent = currentUser.email || "";
  document.getElementById("profile-name").value = profile.display_name || "";
  document.getElementById("profile-phone").value = profile.phone || "";
  customerForms.forEach(form => {
    form.querySelectorAll("button, input, select, textarea").forEach(control => {
      control.disabled = false;
    });
  });
  const today = new Date();
  document.getElementById("customer-reservation-date").min = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  try {
    await loadCustomerRecords();
    showStatus(dashboardStatus, "");
  } catch (loadError) {
    console.error("Could not load customer records:", loadError);
    showStatus(dashboardStatus, loadError.message);
  }
}

document.getElementById("signout-button").addEventListener("click", async () => {
  if (!deliSupabase) return;
  const { error } = await deliSupabase.auth.signOut();
  if (error) {
    showStatus(dashboardStatus, `Sign out failed: ${error.message}`);
    return;
  }
  window.location.assign("account.html");
});

document.getElementById("profile-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!deliSupabase || !currentUser || !currentProfile) return;
  const formData = new FormData(event.currentTarget);
  const displayName = String(formData.get("display_name")).trim();
  const phone = String(formData.get("phone")).trim();
  const { error } = await deliSupabase.from("profiles")
    .update({ display_name: displayName, phone })
    .eq("id", currentUser.id)
    .select("id")
    .single();
  if (error) {
    showStatus(profileStatus, `Your profile could not be saved: ${error.message}`);
    return;
  }
  currentProfile.display_name = displayName;
  currentProfile.phone = phone;
  document.getElementById("customer-name").textContent = displayName || "friend";
  showStatus(profileStatus, "Your details have been saved.");
});

document.getElementById("favorite-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!deliSupabase || !currentUser) return;
  const menuItemId = document.getElementById("favorite-menu-item").value;
  const { error } = await deliSupabase.from("favorites")
    .insert({ user_id: currentUser.id, menu_item_id: menuItemId })
    .select("menu_item_id")
    .single();
  if (error) {
    showStatus(favoriteStatus, `That menu item could not be saved: ${error.message}`);
    return;
  }
  showStatus(favoriteStatus, "Added to your saved menu items.");
  await loadCustomerRecords().catch(error => showStatus(favoriteStatus, error.message));
});

document.getElementById("favorites-list").addEventListener("click", async event => {
  const button = event.target.closest("[data-favorite-remove]");
  if (!button || !deliSupabase || !currentUser) return;
  const { error } = await deliSupabase.from("favorites")
    .delete()
    .eq("user_id", currentUser.id)
    .eq("menu_item_id", button.dataset.favoriteRemove)
    .select("menu_item_id")
    .single();
  if (error) {
    showStatus(favoriteStatus, `That favourite could not be removed: ${error.message}`);
    return;
  }
  showStatus(favoriteStatus, "Removed from your saved menu items.");
  await loadCustomerRecords().catch(error => showStatus(favoriteStatus, error.message));
});

document.getElementById("customer-reservation-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!deliSupabase || !currentUser || !currentProfile) return;
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const formData = new FormData(form);
  const date = String(formData.get("reservation_date"));
  const time = String(formData.get("requested_time"));
  const guestCount = Number(formData.get("guest_count"));
  if (date < document.getElementById("customer-reservation-date").min) {
    showStatus(reservationStatus, "Choose today or a future date.");
    return;
  }
  if (time < "11:00" || time > "22:00") {
    showStatus(reservationStatus, "Choose a requested time between 11:00 and 22:00.");
    return;
  }
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 50) {
    showStatus(reservationStatus, "Guest count must be between 1 and 50.");
    return;
  }

  const { error } = await deliSupabase.from("reservations").insert({
    user_id: currentUser.id,
    name: currentProfile.display_name,
    email: currentUser.email,
    reservation_date: date,
    requested_time: time,
    guest_count: guestCount,
    notes: String(formData.get("notes") || "").trim()
  }).select("id").single();
  if (error) {
    showStatus(reservationStatus, `Your reservation request could not be saved: ${error.message}`);
    return;
  }
  form.reset();
  document.getElementById("customer-reservation-guests").value = "2";
  showStatus(reservationStatus, "Request received. It is not confirmed until the 3eFs team replies.");
  await loadCustomerRecords().catch(error => showStatus(reservationStatus, error.message));
});

initializeCustomerDashboard().catch(error => {
  console.error("Customer dashboard initialization failed:", error);
  showStatus(dashboardStatus, error.message || "The dashboard could not be loaded. Please reload and try again.");
});
