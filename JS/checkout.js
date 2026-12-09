/* ==========================================================================
   THE ETHNIC EDIT - Checkout Validation & Order Confirmation
   Orders are saved in the database by the server, which re-checks prices
   and stock. Payment is still simulated: no real payment is charged.
   ========================================================================== */

window.EthnicEditCheckout = (() => {
  const { STORAGE_KEYS, readStorage, writeStorage, showToast, escapeHTML, HAS_SERVER, apiRequest } =
    window.EthnicEditApp;

  function renderCheckoutPage() {
    const root = document.getElementById("checkout-page-root");
    if (!root) return;

    const { items, subtotal, deliveryFee, grandTotal } = window.EthnicEditCart.getCartTotals();
    const { formatINR } = window.EthnicEditData;
    const currentUser = window.EthnicEditAuth?.getCurrentUser();

    if (!items.length) {
      root.innerHTML = `
        <div class="empty-state">
          <h3>Your Bag Is Empty</h3>
          <p>Add an ensemble or accessory to your Shopping Bag before proceeding to checkout.</p>
          <a href="shop.html" class="btn btn-primary">Return to Shop</a>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="demo-notice">
        <strong>Demo payments:</strong> your order is saved to our system, but no real payment is taken and nothing is shipped.
      </div>

      <div class="checkout-layout">
        <form id="checkout-form" class="surface-card" novalidate>
          <h2>Customer & Delivery Details</h2>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="co-name">Full Name *</label>
              <input class="form-control" id="co-name" type="text" value="${escapeHTML(currentUser?.name || "")}" placeholder="e.g., Aarohi Sharma" required>
              <div class="form-error" id="err-co-name"></div>
            </div>
            <div class="form-group">
              <label class="form-label" for="co-email">Email Address *</label>
              <input class="form-control" id="co-email" type="email" value="${escapeHTML(currentUser?.email || "")}" placeholder="you@example.com" required>
              <div class="form-error" id="err-co-email"></div>
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="co-phone">Mobile Number *</label>
              <input class="form-control" id="co-phone" type="tel" placeholder="10-digit mobile number" required>
              <div class="form-error" id="err-co-phone"></div>
            </div>
            <div class="form-group">
              <label class="form-label" for="co-pincode">PIN Code *</label>
              <input class="form-control" id="co-pincode" type="text" maxlength="6" placeholder="e.g., 400001" required>
              <div class="form-error" id="err-co-pincode"></div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="co-street">Street Address & Landmark *</label>
            <input class="form-control" id="co-street" type="text" placeholder="House / Flat No., Building, Street" required>
            <div class="form-error" id="err-co-street"></div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="co-city">City *</label>
              <input class="form-control" id="co-city" type="text" placeholder="e.g., Mumbai" required>
              <div class="form-error" id="err-co-city"></div>
            </div>
            <div class="form-group">
              <label class="form-label" for="co-state">State *</label>
              <input class="form-control" id="co-state" type="text" placeholder="e.g., Maharashtra" required>
              <div class="form-error" id="err-co-state"></div>
            </div>
          </div>

          <h2 style="margin-top:1.75rem;">Payment Method (Demo)</h2>
          <div class="payment-methods">
            <label class="payment-option">
              <input type="radio" name="paymentMethod" value="UPI / QR (Simulated)" checked>
              <div>
                <strong>UPI / Instant QR (Simulated)</strong>
                <span>Google Pay, PhonePe, Paytm — front-end confirmation demo</span>
              </div>
            </label>
            <label class="payment-option">
              <input type="radio" name="paymentMethod" value="Credit / Debit Card (Simulated)">
              <div>
                <strong>Credit / Debit Card (Simulated)</strong>
                <span>No real card details are collected or transmitted</span>
              </div>
            </label>
            <label class="payment-option">
              <input type="radio" name="paymentMethod" value="Cash on Delivery (Simulated)">
              <div>
                <strong>Cash on Delivery (Simulated)</strong>
                <span>Recorded in your local order history</span>
              </div>
            </label>
          </div>

          <button type="submit" class="btn btn-primary btn-lg btn-block">Place Order (Demo) &bull; ${formatINR(grandTotal)}</button>
        </form>

        <aside class="surface-card summary-card">
          <h2>Order Summary</h2>
          <div style="display:grid; gap:0.85rem; margin-bottom:1.25rem;">
            ${items
              .map(
                (entry) => `
                <div style="display:flex;justify-content:space-between;gap:0.75rem;font-size:0.9rem;">
                  <span>${escapeHTML(entry.product.name)} (${escapeHTML(entry.size)}) &times; ${entry.qty}</span>
                  <strong>${formatINR(entry.lineTotal)}</strong>
                </div>
              `
              )
              .join("")}
          </div>
          <div class="summary-row">
            <span>Subtotal</span>
            <strong>${formatINR(subtotal)}</strong>
          </div>
          <div class="summary-row">
            <span>Delivery Charges</span>
            <strong>${deliveryFee === 0 ? "FREE" : formatINR(deliveryFee)}</strong>
          </div>
          <div class="summary-row total">
            <span>Grand Total</span>
            <span>${formatINR(grandTotal)}</span>
          </div>
        </aside>
      </div>
    `;

    const form = document.getElementById("checkout-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const fields = {
        name: document.getElementById("co-name").value.trim(),
        email: document.getElementById("co-email").value.trim(),
        phone: document.getElementById("co-phone").value.replace(/\D/g, ""),
        pincode: document.getElementById("co-pincode").value.trim(),
        street: document.getElementById("co-street").value.trim(),
        city: document.getElementById("co-city").value.trim(),
        state: document.getElementById("co-state").value.trim()
      };

      const errors = {
        name: fields.name.length < 2 ? "Enter recipient's full name." : "",
        email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) ? "Enter a valid email." : "",
        phone: fields.phone.length !== 10 ? "Enter a valid 10-digit mobile number." : "",
        pincode: !/^\d{6}$/.test(fields.pincode) ? "Enter a valid 6-digit PIN code." : "",
        street: fields.street.length < 5 ? "Enter complete street address." : "",
        city: fields.city.length < 2 ? "Enter city name." : "",
        state: fields.state.length < 2 ? "Enter state name." : ""
      };

      let hasError = false;
      Object.entries(errors).forEach(([key, msg]) => {
        const el = document.getElementById(`err-co-${key}`);
        if (el) el.textContent = msg;
        if (msg) hasError = true;
      });

      if (hasError) {
        showToast("Please fix the highlighted checkout fields.", "error");
        return;
      }

      const paymentMethod = form.querySelector("input[name='paymentMethod']:checked")?.value || "Simulated";

      if (!HAS_SERVER) {
        showToast("Checkout needs the server. Run `npm start` and open http://localhost:8080", "error");
        return;
      }

      const submitBtn = form.querySelector("button[type='submit']");
      submitBtn.disabled = true;

      let orderRecord;
      try {
        orderRecord = await apiRequest("/api/orders", {
          method: "POST",
          body: {
            ...fields,
            paymentMethod,
            items: items.map((entry) => ({
              id: entry.product.id,
              size: entry.size,
              color: entry.color,
              qty: entry.qty
            }))
          }
        });
      } catch (err) {
        showToast(err.message, "error");
        submitBtn.disabled = false;
        return;
      }

      const { orderId, grandTotal: chargedTotal } = orderRecord;

      // Guests: remember the order in this browser so My Orders can show it.
      if (!currentUser) {
        const orders = readStorage(STORAGE_KEYS.ORDERS, []);
        orders.unshift(orderRecord);
        writeStorage(STORAGE_KEYS.ORDERS, orders.slice(0, 50));
      }
      window.EthnicEditCart.clearCart();

      showToast("Order placed successfully!", "success");

      root.innerHTML = `
        <div class="surface-card" style="max-width:720px;margin:0 auto;text-align:center;padding:3rem 2rem;">
          <span class="eyebrow">Order Confirmation</span>
          <h2 style="font-size:2.4rem;margin-bottom:0.75rem;">Thank You, ${escapeHTML(fields.name)}</h2>
          <p class="text-muted" style="margin-bottom:1.5rem;">
            Your boutique order <strong>${escapeHTML(orderId)}</strong> has been placed.
            A confirmation email is on its way to <strong>${escapeHTML(orderRecord.customer.email)}</strong>.
          </p>
          <div class="ethnic-divider"><span class="ethnic-divider-motif"></span></div>
          <div style="text-align:left;background:var(--ivory);padding:1.25rem;border-radius:var(--radius-sm);border:1px solid var(--border-light);margin-bottom:1.75rem;">
            <p><strong>Order Total:</strong> ${formatINR(chargedTotal)}</p>
            <p><strong>Payment Mode:</strong> ${escapeHTML(paymentMethod)}</p>
            <p><strong>Delivery To:</strong> ${escapeHTML(fields.street)}, ${escapeHTML(fields.city)}, ${escapeHTML(fields.state)} - ${escapeHTML(fields.pincode)}</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:1rem;">
            <a href="my-orders.html" class="btn btn-primary">View My Orders</a>
            <a href="shop.html" class="btn btn-outline">Continue Shopping</a>
          </div>
        </div>
      `;
    });
  }

  document.addEventListener("DOMContentLoaded", renderCheckoutPage);

  return { renderCheckoutPage };
})();
