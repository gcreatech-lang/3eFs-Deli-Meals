document.documentElement.classList.remove("no-js");

const deliSupabase = window.deliSupabase;
const adminStatus = document.getElementById("admin-dashboard-status");
const ORDER_STATUSES = ["pending", "confirmed", "preparing", "ready", "completed", "cancelled"];
const RESERVATION_STATUSES = ["pending", "confirmed", "declined", "cancelled"];
const refreshButtons = document.querySelectorAll("[data-refresh]");

refreshButtons.forEach(button => {
  button.disabled = true;
});

function showStatus(message) {
  adminStatus.textContent = message;
}

function addCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value == null || value === "" ? "—" : String(value);
  row.append(cell);
  return cell;
}

function relationValue(relation) {
  return Array.isArray(relation) ? relation[0] : relation;
}

function countLabel(value) {
  return value == null ? "—" : new Intl.NumberFormat().format(value);
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

async function updateStatus(table, id, value, select, previousValue) {
  select.disabled = true;
  const { error } = await deliSupabase.from(table)
    .update({ status: value })
    .eq("id", id)
    .select("id")
    .single();
  if (error) {
    select.value = previousValue;
    showStatus(`The ${table === "orders" ? "order" : "reservation"} status could not be updated: ${error.message}`);
    select.disabled = false;
    return;
  }
  select.dataset.originalStatus = value;
  select.disabled = false;
  showStatus("Status updated.");
}

function addStatusSelect(row, table, record, statuses) {
  const cell = document.createElement("td");
  const select = document.createElement("select");
  select.className = "dashboard-status-select";
  select.setAttribute("aria-label", `Update ${table === "orders" ? "order" : "reservation"} status`);
  statuses.forEach(status => select.add(new Option(status, status)));
  select.value = record.status;
  select.dataset.originalStatus = record.status;
  select.addEventListener("change", () => {
    updateStatus(table, record.id, select.value, select, select.dataset.originalStatus)
      .catch(error => {
        console.error(`Could not update ${table} status:`, error);
        showStatus(`The status could not be updated: ${error.message || "Unexpected error."}`);
        select.value = select.dataset.originalStatus;
        select.disabled = false;
      });
  });
  cell.append(select);
  row.append(cell);
}

function renderOrders(orders) {
  const body = document.getElementById("admin-orders-body");
  body.replaceChildren();
  if (!orders.length) {
    const row = body.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 5;
    cell.textContent = "No orders have been saved yet.";
    return;
  }
  orders.forEach(order => {
    const row = body.insertRow();
    addCell(row, order.id.slice(0, 8).toUpperCase());
    const customer = relationValue(order.customer);
    addCell(row, customer ? `${customer.display_name || "Customer"} · ${customer.email}` : order.user_id);
    const items = (order.order_items || []).map(item => `${item.quantity} × ${item.item_name}`).join(", ");
    addCell(row, items || "—");
    addCell(row, new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(order.total_usd)));
    addStatusSelect(row, "orders", order, ORDER_STATUSES);
  });
}

function renderReservations(reservations) {
  const body = document.getElementById("admin-reservations-body");
  body.replaceChildren();
  if (!reservations.length) {
    const row = body.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 5;
    cell.textContent = "No reservation requests have been saved.";
    return;
  }
  reservations.forEach(reservation => {
    const row = body.insertRow();
    const customer = relationValue(reservation.customer);
    addCell(row, customer ? `${customer.display_name || reservation.name} · ${customer.email}` : `${reservation.name} · ${reservation.email}`);
    addCell(row, `${reservation.reservation_date} · ${reservation.requested_time.slice(0, 5)}`);
    addCell(row, reservation.guest_count);
    addCell(row, reservation.notes);
    addStatusSelect(row, "reservations", reservation, RESERVATION_STATUSES);
  });
}

function renderCustomers(customers) {
  const body = document.getElementById("admin-customers-body");
  body.replaceChildren();
  if (!customers.length) {
    const row = body.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 5;
    cell.textContent = "No customer accounts have been created.";
    return;
  }
  customers.forEach(customer => {
    const row = body.insertRow();
    addCell(row, customer.display_name);
    addCell(row, customer.email);
    addCell(row, customer.phone);
    addCell(row, customer.role);
    addCell(row, new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(customer.created_at)));
  });
}

async function loadAdminData() {
  showStatus("Loading operations data…");
  const [customersCount, ordersCount, reservationsCount, menuCount, ordersResult, reservationsResult, customersResult] = await Promise.all([
    deliSupabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    deliSupabase.from("orders").select("id", { count: "exact", head: true }),
    deliSupabase.from("reservations").select("id", { count: "exact", head: true }),
    deliSupabase.from("menu_items").select("id", { count: "exact", head: true }).eq("is_available", true),
    deliSupabase.from("orders").select("id,user_id,order_type,status,total_usd,created_at,order_items(item_name,quantity),customer:profiles(display_name,email)").order("created_at", { ascending: false }).limit(100),
    deliSupabase.from("reservations").select("id,user_id,name,email,reservation_date,requested_time,guest_count,notes,status,created_at,customer:profiles(display_name,email)").order("created_at", { ascending: false }).limit(100),
    deliSupabase.from("profiles").select("id,email,display_name,phone,role,created_at").order("created_at", { ascending: false }).limit(100)
  ]);
  const failed = [customersCount, ordersCount, reservationsCount, menuCount, ordersResult, reservationsResult, customersResult].find(result => result.error);
  if (failed) {
    throw new Error(`Operations data could not be loaded: ${failed.error.message}`);
  }

  document.getElementById("stat-customers").textContent = countLabel(customersCount.count);
  document.getElementById("stat-orders").textContent = countLabel(ordersCount.count);
  document.getElementById("stat-reservations").textContent = countLabel(reservationsCount.count);
  document.getElementById("stat-menu-items").textContent = countLabel(menuCount.count);
  renderOrders(ordersResult.data);
  renderReservations(reservationsResult.data);
  renderCustomers(customersResult.data.filter(profile => profile.role === "customer"));
  showStatus("");
}

async function initializeAdminDashboard() {
  if (!deliSupabase) {
    showStatus(window.deliSupabaseError || "Account services are not configured.");
    document.querySelectorAll(".dashboard-main button, .dashboard-main input, .dashboard-main select, .dashboard-main textarea").forEach(control => {
      control.disabled = true;
    });
    return;
  }
  const { data, error } = await deliSupabase.auth.getUser();
  if (error) {
    showStatus(`Your sign-in could not be checked: ${error.message}`);
    return;
  }
  if (!data.user) {
    window.location.replace("account.html");
    return;
  }
  document.getElementById("admin-email").textContent = data.user.email || "";
  const { data: profile, error: profileError } = await deliSupabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();
  if (profileError) {
    showStatus(`Your access could not be verified: ${profileError.message}`);
    return;
  }
  if (profile.role !== "super_admin") {
    window.location.replace("customer-dashboard.html");
    return;
  }
  refreshButtons.forEach(button => {
    button.disabled = false;
  });
  await loadAdminData();
}

document.getElementById("admin-signout-button").addEventListener("click", async () => {
  if (!deliSupabase) return;
  const { error } = await deliSupabase.auth.signOut();
  if (error) {
    showStatus(`Sign out failed: ${error.message}`);
    return;
  }
  window.location.assign("account.html");
});

refreshButtons.forEach(button => {
  button.addEventListener("click", () => {
    loadAdminData().catch(error => {
      console.error("Could not refresh admin data:", error);
      showStatus(error.message || "Operations data could not be refreshed.");
    });
  });
});

initializeAdminDashboard().catch(error => {
  console.error("Admin dashboard initialization failed:", error);
  showStatus(error.message || "The dashboard could not be loaded. Please reload and try again.");
});
