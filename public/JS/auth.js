/* ==========================================================================
   THE ETHNIC EDIT - Customer Accounts & Orders History
   Sign-in is checked by the server (server/auth.js). The browser only keeps
   a copy of the customer's name and email to show in the header.
   ========================================================================== */

window.EthnicEditAuth = (() => {
  const {
    STORAGE_KEYS, readStorage, writeStorage, showToast, syncAccountLink, escapeHTML,
    HAS_SERVER, apiRequest, applyAccountItems
  } = window.EthnicEditApp;

  function getCurrentUser() {
    return readStorage(STORAGE_KEYS.CURRENT_USER, null);
  }

  // After signing in: combine what was in the bag before signing in with
  // what the account already had saved, and save the result to the account.
  function finishSignIn(data) {
    const localCart = window.EthnicEditCart ? window.EthnicEditCart.getCart() : readStorage(STORAGE_KEYS.CART, []);
    const localWish = readStorage(STORAGE_KEYS.WISHLIST, []).filter((id) => window.EthnicEditData.findProduct(id));

    const cart = data.cart.map((item) => ({ ...item }));
    localCart.forEach((item) => {
      const same = cart.find((c) => c.id === item.id && c.size === item.size && c.color === item.color);
      if (same) same.qty = Math.min(20, Math.max(same.qty, item.qty));
      else cart.push(item);
    });
    const wishlist = [...new Set([...data.wishlist, ...localWish])];

    writeStorage(STORAGE_KEYS.CURRENT_USER, data.user, false);
    applyAccountItems(cart, wishlist);
    writeStorage(STORAGE_KEYS.CART, cart);          // saves to the account
    writeStorage(STORAGE_KEYS.WISHLIST, wishlist);  // saves to the account
    syncAccountLink();
  }

  async function logout() {
    try {
      if (HAS_SERVER) await apiRequest("/api/logout", { method: "POST" });
    } catch (err) {
      console.warn(err);
    }
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    // Don't leave this customer's bag behind for the next person on this computer.
    applyAccountItems([], []);
    syncAccountLink();
    showToast("You have signed out of your boutique account.", "info");
    if (window.location.pathname.endsWith("my-orders.html")) {
      renderMyOrdersPage();
    }
  }

  function needServer() {
    if (HAS_SERVER) return false;
    showToast("Accounts need the server. Run `npm start` and open http://localhost:8080", "error");
    return true;
  }

  // Replaces the sign-in / sign-up card with "check your inbox".
  function showCheckInbox(form, email, note) {
    const card = form.closest(".auth-card") || form.parentElement;
    card.innerHTML = `
      <span class="eyebrow" style="display:block;text-align:center;">One Last Step</span>
      <h2>Check Your Email</h2>
      <p class="auth-subtitle">
        We sent a verification link to <strong>${escapeHTML(email)}</strong>.
        Click it to finish setting up your account. It works for 24 hours.
      </p>
      ${note ? `<div class="demo-notice">${escapeHTML(note)}</div>` : ""}
      <p class="text-muted" style="font-size:0.9rem;margin-bottom:1rem;">
        Can't find it? Look in your Spam or Promotions folder.
      </p>
      <button type="button" class="btn btn-outline btn-block" id="resend-verify-btn">Resend Link</button>
      <p class="auth-footer-link"><a href="login.html">Back to Sign In</a></p>
    `;
    const btn = card.querySelector("#resend-verify-btn");
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        await apiRequest("/api/resend-verification", { method: "POST", body: { email } });
        showToast("If your account still needs verifying, a new link is on its way.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
      // Wait a minute before allowing another resend.
      let left = 60;
      const timer = setInterval(() => {
        btn.textContent = `Resend Link (${--left}s)`;
        if (left <= 0) {
          clearInterval(timer);
          btn.textContent = "Resend Link";
          btn.disabled = false;
        }
      }, 1000);
    });
  }

  function setBusy(form, busy) {
    const btn = form.querySelector("button[type='submit']");
    if (btn) btn.disabled = busy;
  }

  function initLoginPage() {
    const form = document.getElementById("login-form");
    if (!form) return;

    const existing = getCurrentUser();
    if (existing) {
      const notice = document.getElementById("auth-already-signed-in");
      if (notice) {
        notice.innerHTML = `
          <div class="demo-notice">
            Signed in as <strong>${escapeHTML(existing.name)}</strong> (${escapeHTML(existing.email)}).
            <a href="my-orders.html" style="text-decoration:underline;font-weight:600;">View My Orders</a> or
            <button type="button" id="inline-logout-btn" style="text-decoration:underline;font-weight:600;color:var(--burgundy);">Sign Out</button>.
          </div>
        `;
        document.getElementById("inline-logout-btn")?.addEventListener("click", () => {
          logout();
          notice.innerHTML = "";
        });
      }
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = form.querySelector("#login-email").value.trim().toLowerCase();
      const password = form.querySelector("#login-password").value;

      const emailErr = document.getElementById("login-email-error");
      const passErr = document.getElementById("login-password-error");
      if (emailErr) emailErr.textContent = "";
      if (passErr) passErr.textContent = "";

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (emailErr) emailErr.textContent = "Please enter a valid email address.";
        return;
      }
      if (!password) {
        if (passErr) passErr.textContent = "Please enter your password.";
        return;
      }
      if (needServer()) return;

      setBusy(form, true);
      try {
        const data = await apiRequest("/api/login", { method: "POST", body: { email, password } });
        finishSignIn(data);
        showToast(`Welcome back, ${data.user.name.split(" ")[0]}! Redirecting...`, "success");
        setTimeout(() => {
          window.location.href = "my-orders.html";
        }, 700);
      } catch (err) {
        if (err.status === 403 && err.data?.needsVerification) {
          showCheckInbox(form, err.data.email, err.message);
          return;
        }
        if (passErr) passErr.textContent = err.message;
        setBusy(form, false);
      }
    });
  }

  function showLoginNotices() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("verify") === "invalid") {
      showToast("That verification link is invalid or has expired. Sign in to get a new one.", "error");
    }
  }

  function initForgotPasswordPage() {
    const form = document.getElementById("forgot-form");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = form.querySelector("#forgot-email").value.trim().toLowerCase();
      const err = document.getElementById("forgot-email-error");
      err.textContent = "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        err.textContent = "Please enter a valid email address.";
        return;
      }
      if (needServer()) return;
      setBusy(form, true);
      try {
        await apiRequest("/api/forgot-password", { method: "POST", body: { email } });
        form.closest(".auth-card").innerHTML = `
          <span class="eyebrow" style="display:block;text-align:center;">Password Help</span>
          <h2>Check Your Email</h2>
          <p class="auth-subtitle">
            If <strong>${escapeHTML(email)}</strong> has an account, we've sent a link to reset the password.
            It works for 1 hour. Can't find it? Look in your Spam folder.
          </p>
          <p class="auth-footer-link"><a href="login.html">Back to Sign In</a></p>`;
      } catch (error) {
        err.textContent = error.message;
        setBusy(form, false);
      }
    });
  }

  function initResetPasswordPage() {
    const form = document.getElementById("reset-form");
    if (!form) return;
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      form.closest(".auth-card").innerHTML = `
        <h2>Link Missing</h2>
        <p class="auth-subtitle">Open the link from your password reset email, or request a new one.</p>
        <a href="forgot-password.html" class="btn btn-primary btn-block">Request a New Link</a>`;
      return;
    }
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const password = form.querySelector("#reset-password").value;
      const confirm = form.querySelector("#reset-confirm").value;
      const passErr = document.getElementById("reset-password-error");
      const confirmErr = document.getElementById("reset-confirm-error");
      passErr.textContent = "";
      confirmErr.textContent = "";
      if (password.length < 8) {
        passErr.textContent = "Choose a password of at least 8 characters.";
        return;
      }
      if (password !== confirm) {
        confirmErr.textContent = "Passwords do not match.";
        return;
      }
      if (needServer()) return;
      setBusy(form, true);
      try {
        const data = await apiRequest("/api/reset-password", { method: "POST", body: { token, password } });
        finishSignIn(data);
        showToast("Password changed. You're signed in.", "success");
        setTimeout(() => {
          window.location.href = "my-orders.html";
        }, 900);
      } catch (error) {
        passErr.textContent = error.message;
        setBusy(form, false);
      }
    });
  }

  function initSignupPage() {
    const form = document.getElementById("signup-form");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = form.querySelector("#signup-name").value.trim();
      const email = form.querySelector("#signup-email").value.trim().toLowerCase();
      const password = form.querySelector("#signup-password").value;
      const confirm = form.querySelector("#signup-confirm").value;

      const nameErr = document.getElementById("signup-name-error");
      const emailErr = document.getElementById("signup-email-error");
      const passErr = document.getElementById("signup-password-error");
      const confirmErr = document.getElementById("signup-confirm-error");
      [nameErr, emailErr, passErr, confirmErr].forEach((el) => {
        if (el) el.textContent = "";
      });

      let valid = true;
      if (name.length < 2) {
        if (nameErr) nameErr.textContent = "Please enter your full name.";
        valid = false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (emailErr) emailErr.textContent = "Please enter a valid email address.";
        valid = false;
      }
      if (password.length < 8) {
        if (passErr) passErr.textContent = "Choose a password of at least 8 characters.";
        valid = false;
      }
      if (password !== confirm) {
        if (confirmErr) confirmErr.textContent = "Passwords do not match.";
        valid = false;
      }
      if (!valid) return;

      if (needServer()) return;

      setBusy(form, true);
      try {
        const data = await apiRequest("/api/signup", { method: "POST", body: { name, email, password } });
        showCheckInbox(form, data.email, data.warning);
      } catch (err) {
        const target = err.status === 409 ? emailErr : passErr;
        if (target) target.textContent = err.message;
        setBusy(form, false);
      }
    });
  }

  async function renderMyOrdersPage() {
    const root = document.getElementById("my-orders-root");
    if (!root) return;

    const user = getCurrentUser();
    // Signed in: orders come from the database. Guest: orders placed in
    // this browser are remembered locally.
    let orders = readStorage(STORAGE_KEYS.ORDERS, []);
    if (user && HAS_SERVER) {
      try {
        orders = await apiRequest("/api/orders");
      } catch (err) {
        if (err.status === 401) {
          localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
          syncAccountLink();
          return renderMyOrdersPage();
        }
        root.innerHTML = `<div class="empty-state"><h3>Couldn't load your orders</h3><p>${escapeHTML(err.message)}</p></div>`;
        return;
      }
    }
    const { formatINR } = window.EthnicEditData;

    const userBanner = user
      ? `
        <div class="surface-card" style="margin-bottom:2rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;">
          <div>
            <span class="eyebrow">Boutique Member</span>
            <h2 style="margin-bottom:0.2rem;">Welcome, ${escapeHTML(user.name)}</h2>
            <p class="text-muted">${escapeHTML(user.email)}</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="orders-logout-btn">Sign Out</button>
        </div>
      `
      : `
        <div class="demo-notice">
          Showing orders placed as a guest in this browser. <a href="login.html" style="text-decoration:underline;font-weight:600;">Sign in</a> or <a href="signup.html" style="text-decoration:underline;font-weight:600;">create an account</a> to keep your order history on every device.
        </div>
      `;

    if (!orders.length) {
      root.innerHTML = `
        ${userBanner}
        <div class="empty-state">
          <h3>No Orders Placed Yet</h3>
          <p>Once you place an order, your order summary, status, and delivery details will appear here.</p>
          <a href="shop.html" class="btn btn-primary">Explore The Collection</a>
        </div>
      `;
    } else {
      root.innerHTML = `
        ${userBanner}
        <div class="orders-list">
          ${orders
            .map(
              (order) => `
              <article class="order-card">
                <div class="order-card-header">
                  <div>
                    <span class="eyebrow" style="margin-bottom:0.2rem;">Order ID: ${escapeHTML(order.orderId)}</span>
                    <h3 style="margin-bottom:0.2rem;">Placed on ${escapeHTML(order.dateLabel)}</h3>
                    <p class="text-muted" style="font-size:0.86rem;">
                      Recipient: ${escapeHTML(order.customer.fullName)} &bull;
                      Payment: ${escapeHTML(order.paymentMethod)}
                    </p>
                  </div>
                  <div style="text-align:right;">
                    <span class="order-status-pill">${escapeHTML(order.status)}</span>
                    ${order.tracking ? `<div class="text-muted" style="font-size:0.82rem;margin-top:0.35rem;">Tracking: ${escapeHTML(order.tracking)}</div>` : ""}
                    <div style="font-weight:700;color:var(--burgundy);font-size:1.15rem;margin-top:0.45rem;">
                      ${formatINR(order.grandTotal)}
                    </div>
                  </div>
                </div>
                <div class="order-items-mini">
                  ${order.items
                    .map(
                      (it) => `
                      <div class="order-item-row">
                        <span>${escapeHTML(it.name)} (${escapeHTML(it.size)}, ${escapeHTML(it.color)}) &times; ${it.qty}</span>
                        <strong>${formatINR(it.lineTotal)}</strong>
                      </div>
                    `
                    )
                    .join("")}
                </div>
                <p class="text-muted" style="font-size:0.84rem;margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--border-light);">
                  Delivery Address: ${escapeHTML(order.address.street)}, ${escapeHTML(order.address.city)}, ${escapeHTML(order.address.state)} - ${escapeHTML(order.address.pincode)}
                </p>
              </article>
            `
            )
            .join("")}
        </div>
      `;
    }

    document.getElementById("orders-logout-btn")?.addEventListener("click", logout);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initLoginPage();
    initSignupPage();
    showLoginNotices();
    initForgotPasswordPage();
    initResetPasswordPage();
    if (new URLSearchParams(window.location.search).get("verified") === "1") {
      showToast("Email verified. Welcome to The Ethnic Edit!", "success");
      history.replaceState(null, "", window.location.pathname);
    }
    renderMyOrdersPage();
  });

  return {
    getCurrentUser,
    logout,
    renderMyOrdersPage
  };
})();
