/* ==========================================================================
   THE ETHNIC EDIT - Admin Panel (admin.html)
   Talks to /api/admin/... (server/admin.js). The server checks the admin
   sign-in on every request; this file only draws the screens.
   ========================================================================== */

(() => {
  const $ = (id) => document.getElementById(id);
  const STATUSES = ["Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"];

  // ---------- Small helpers ----------
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const when = (d) =>
    new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

  function toast(message, type = "info") {
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.innerHTML = `<span>${esc(message)}</span><button type="button" class="toast-close" aria-label="Close">&times;</button>`;
    el.querySelector("button").onclick = () => el.remove();
    $("toast-container").appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  async function api(path, { method = "GET", body } = {}) {
    const res = await fetch("/api/admin" + path, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== "/login") {
      showLogin();
      throw new Error("Your admin session ended. Please sign in again.");
    }
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  // ---------- Sign in / out ----------
  function showLogin() {
    $("dashboard-view").hidden = true;
    $("admin-who").hidden = true;
    $("login-view").hidden = false;
    $("admin-username").focus();
  }

  function showDashboard(admin) {
    $("login-view").hidden = true;
    $("admin-who").hidden = false;
    $("admin-name").textContent = admin.username;
    $("dashboard-view").hidden = false;
    loadStats();
    openTab(currentTab);
  }

  $("admin-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type='submit']");
    $("admin-login-error").textContent = "";
    btn.disabled = true;
    try {
      const { admin } = await api("/login", {
        method: "POST",
        body: { username: $("admin-username").value, password: $("admin-password").value }
      });
      $("admin-password").value = "";
      showDashboard(admin);
    } catch (err) {
      $("admin-login-error").textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  $("admin-logout").addEventListener("click", async () => {
    await api("/logout", { method: "POST" }).catch(() => {});
    showLogin();
  });

  // ---------- Stats ----------
  async function loadStats() {
    try {
      const s = await api("/stats");
      const tiles = [
        ["Orders", s.orders],
        ["Revenue", inr(s.revenue)],
        ["To Ship", s.toShip, s.toShip > 0],
        ["Customers", s.customers],
        ["Low Stock (≤3)", s.lowStock, s.lowStock > 0],
        ["Messages", s.messages],
        ["Subscribers", s.subscribers]
      ];
      $("stats").innerHTML = tiles
        .map(([label, value, warn]) => `<div class="stat${warn ? " warn" : ""}"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div></div>`)
        .join("");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  // ---------- Tabs ----------
  let currentTab = "orders";
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => openTab(tab.dataset.tab));
  });

  function openTab(name) {
    currentTab = name;
    document.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
    $("panel").innerHTML = `<p class="muted">Loading…</p>`;
    ({ orders: renderOrders, products: renderProducts, customers: renderCustomers, messages: renderMessages, subscribers: renderSubscribers })[name]()
      .catch((err) => {
        $("panel").innerHTML = `<p class="form-error">${esc(err.message)}</p>`;
      });
  }

  const table = (head, rows, emptyText) => `
    <div class="table-wrap"><table class="admin">
      <thead><tr>${head}</tr></thead>
      <tbody>${rows || `<tr><td class="empty-row" colspan="20">${esc(emptyText)}</td></tr>`}</tbody>
    </table></div>`;

  // ---------- Orders ----------
  let orderFilter = "";
  async function renderOrders() {
    const orders = await api("/orders" + (orderFilter ? `?status=${encodeURIComponent(orderFilter)}` : ""));
    const rows = orders
      .map(
        (o) => `
        <tr>
          <td><strong>${esc(o.orderNumber)}</strong><div class="muted">${esc(when(o.createdAt))}</div></td>
          <td>${esc(o.fullName)}${o.guest ? ' <span class="pill">Guest</span>' : ""}
            <div class="muted">${esc(o.email)} · ${esc(o.phone)}</div>
            <div class="muted">${esc(o.street)}, ${esc(o.city)}, ${esc(o.state)} - ${esc(o.pincode)}</div></td>
          <td><ul class="items-list">${o.items
            .map((i) => `<li>${esc(i.name)} (${esc(i.size)}, ${esc(i.color)}) × ${i.qty}</li>`)
            .join("")}</ul></td>
          <td class="num"><strong>${inr(o.grandTotal)}</strong><div class="muted">${esc(o.paymentMethod)}</div></td>
          <td>
            <select class="form-control" data-order="${o.id}" data-current="${esc(o.status)}" aria-label="Status for ${esc(o.orderNumber)}"
              ${o.status === "Cancelled" ? "disabled" : ""}>
              ${STATUSES.map((s) => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}
            </select>
            <div class="muted" data-tracking style="margin-top:0.4rem;">${o.tracking ? `Tracking: ${esc(o.tracking)}` : ""}</div>
          </td>
        </tr>`
      )
      .join("");

    $("panel").innerHTML = `
      <div class="toolbar">
        <label class="form-label" for="order-filter" style="margin:0;">Show</label>
        <select class="form-control" id="order-filter">
          <option value="">All orders</option>
          ${STATUSES.map((s) => `<option ${s === orderFilter ? "selected" : ""}>${s}</option>`).join("")}
        </select>
        <span class="muted">${orders.length} order${orders.length === 1 ? "" : "s"}</span>
      </div>
      ${table(
        `<th>Order</th><th>Customer &amp; Address</th><th>Items</th><th class="num">Total</th><th>Status</th>`,
        rows,
        "No orders yet."
      )}`;

    $("order-filter").addEventListener("change", (e) => {
      orderFilter = e.target.value;
      openTab("orders");
    });

    $("panel").querySelectorAll("select[data-order]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const status = sel.value;
        if (status === "Cancelled" && !confirm("Cancel this order? Its pieces go back into stock, and it can't be reopened.")) {
          sel.value = sel.dataset.current;
          return;
        }
        let tracking;
        if (status === "Shipped") {
          tracking = prompt(
            "Courier and tracking number (optional, included in the customer's email).\nExample: Delhivery 1234567890",
            ""
          );
          if (tracking === null) {
            // Pressed Cancel: leave the order as it was.
            sel.value = sel.dataset.current;
            return;
          }
        }
        if ((status === "Shipped" || status === "Delivered") &&
            !confirm(`Mark as ${status}? The customer will be emailed.`)) {
          sel.value = sel.dataset.current;
          return;
        }
        sel.disabled = true;
        try {
          const r = await api(`/orders/${sel.dataset.order}`, { method: "PATCH", body: { status, tracking } });
          sel.dataset.current = status;
          if (tracking) sel.parentElement.querySelector("[data-tracking]").textContent = `Tracking: ${tracking}`;
          toast(
            r.emailed ? `Order marked ${status}. Customer emailed.`
              : (status === "Shipped" || status === "Delivered") ? `Order marked ${status}, but the email couldn't be sent (see server log).`
              : `Order marked ${status}.`,
            r.emailed || !(status === "Shipped" || status === "Delivered") ? "success" : "error"
          );
          loadStats();
        } catch (err) {
          sel.value = sel.dataset.current;
          toast(err.message, "error");
        } finally {
          sel.disabled = sel.value === "Cancelled";
        }
      });
    });
  }

  // ---------- Products ----------
  async function renderProducts() {
    const products = await api("/products");
    const stockPill = (n) =>
      n === 0 ? '<span class="pill out">Sold out</span>' : n <= 3 ? '<span class="pill low">Low</span>' : "";
    const rows = products
      .map(
        (p) => `
        <tr data-product="${esc(p.id)}">
          <td><img class="thumb" src="${esc(p.image)}" alt=""></td>
          <td><strong>${esc(p.name)}</strong><div class="muted">${esc(p.category)} · ${esc(p.sku)}</div></td>
          <td class="num"><input class="form-control" type="number" min="1" step="1" name="price" value="${p.price}" aria-label="Price"></td>
          <td class="num"><input class="form-control" type="number" min="1" step="1" name="originalPrice" value="${p.originalPrice}" aria-label="Original price"></td>
          <td class="num" data-discount>${p.discountPercent}%</td>
          <td class="num"><input class="form-control" type="number" min="0" step="1" name="stock" value="${p.stock}" aria-label="Stock"> ${stockPill(p.stock)}</td>
          <td><button type="button" class="btn btn-sm btn-primary" data-save>Save</button></td>
        </tr>`
      )
      .join("");

    $("panel").innerHTML = `
      <p class="muted" style="margin-bottom:1rem;">Prices are in rupees. Changes show on the shop as soon as you save.</p>
      ${table(
        `<th></th><th>Product</th><th class="num">Price (₹)</th><th class="num">Original (₹)</th><th class="num">Off</th><th class="num">Stock</th><th></th>`,
        rows,
        "No products. Run npm run db:setup."
      )}`;

    $("panel").querySelectorAll("[data-save]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const row = btn.closest("tr");
        const val = (name) => Number(row.querySelector(`[name="${name}"]`).value);
        btn.disabled = true;
        try {
          const r = await api(`/products/${encodeURIComponent(row.dataset.product)}`, {
            method: "PATCH",
            body: { price: val("price"), originalPrice: val("originalPrice"), stock: val("stock") }
          });
          row.querySelector("[data-discount]").textContent = `${r.discountPercent}%`;
          toast("Product saved.", "success");
          loadStats();
        } catch (err) {
          toast(err.message, "error");
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  // ---------- Customers ----------
  async function renderCustomers() {
    const list = await api("/customers");
    const rows = list
      .map(
        (c) => `<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.email)}
          ${c.verified ? "" : ' <span class="pill low">Not verified</span>'}</td><td>${esc(when(c.createdAt))}</td>
          <td class="num">${c.orders}</td><td class="num">${inr(c.spent)}</td></tr>`
      )
      .join("");
    $("panel").innerHTML = table(
      `<th>Name</th><th>Email</th><th>Joined</th><th class="num">Orders</th><th class="num">Spent</th>`,
      rows,
      "No customer accounts yet."
    );
  }

  // ---------- Messages ----------
  async function renderMessages() {
    const list = await api("/messages");
    const rows = list
      .map(
        (m) => `<tr><td style="white-space:nowrap;">${esc(when(m.createdAt))}</td>
          <td><strong>${esc(m.name)}</strong><div class="muted"><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></div></td>
          <td><strong>${esc(m.subject || "(no subject)")}</strong><div class="msg-text">${esc(m.message)}</div></td></tr>`
      )
      .join("");
    $("panel").innerHTML = table(`<th>Received</th><th>From</th><th>Message</th>`, rows, "No messages yet.");
  }

  // ---------- Newsletter ----------
  async function renderSubscribers() {
    const list = await api("/subscribers");
    const rows = list.map((s) => `<tr><td>${esc(s.email)}</td><td>${esc(when(s.createdAt))}</td></tr>`).join("");
    $("panel").innerHTML = `
      <div class="toolbar">
        <span class="muted">${list.length} subscriber${list.length === 1 ? "" : "s"}</span>
        ${list.length ? '<button type="button" class="btn btn-sm btn-outline" id="copy-emails">Copy all emails</button>' : ""}
      </div>
      ${table(`<th>Email</th><th>Subscribed</th>`, rows, "No subscribers yet.")}`;
    $("copy-emails")?.addEventListener("click", async () => {
      await navigator.clipboard.writeText(list.map((s) => s.email).join(", "));
      toast("Emails copied.", "success");
    });
  }

  // ---------- Start ----------
  if (!location.protocol.startsWith("http")) {
    document.querySelector("main").innerHTML =
      '<p class="admin-login surface-card">The admin panel needs the server. Run <code>npm start</code> and open http://localhost:8080/admin.html</p>';
    return;
  }
  api("/me").then(({ admin }) => showDashboard(admin)).catch(() => showLogin());
})();
