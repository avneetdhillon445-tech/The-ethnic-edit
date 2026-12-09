/* ==========================================================================
   THE ETHNIC EDIT - Shopping Cart Persistence & Calculations
   ========================================================================== */

window.EthnicEditCart = (() => {
  const { STORAGE_KEYS, readStorage, writeStorage, showToast, updateHeaderBadges, escapeHTML } =
    window.EthnicEditApp;

  const FREE_SHIPPING_THRESHOLD = 4999;
  const STANDARD_DELIVERY_FEE = 199;

  // Items for products that are no longer sold are ignored.
  function getCart() {
    const { findProduct } = window.EthnicEditData;
    return readStorage(STORAGE_KEYS.CART, []).filter((item) => findProduct(item?.id));
  }

  function saveCart(cart, animateBadge = false) {
    writeStorage(STORAGE_KEYS.CART, cart);
    updateHeaderBadges(animateBadge);
  }

  function addToCart(productId, options = {}, silent = false) {
    const product = window.EthnicEditData.getProductById(productId);
    const size = options.size || product.sizes[0];
    const color = options.color || product.colors[0].name;
    const qty = Math.max(1, Number(options.qty) || 1);

    const cart = getCart();
    const existing = cart.find(
      (item) => item.id === product.id && item.size === size && item.color === color
    );

    if (existing) {
      existing.qty += qty;
    } else {
      cart.push({
        id: product.id,
        size,
        color,
        qty
      });
    }

    saveCart(cart, true);
    if (!silent) {
      showToast(`Added "${product.name}" to your Shopping Bag.`, "success");
    }
  }

  function updateQuantity(index, delta) {
    const cart = getCart();
    if (!cart[index]) return;
    const nextQty = cart[index].qty + delta;
    if (nextQty <= 0) {
      cart.splice(index, 1);
    } else {
      cart[index].qty = nextQty;
    }
    saveCart(cart, true);
    renderCartPage();
  }

  function removeItem(index) {
    const cart = getCart();
    if (!cart[index]) return;
    cart.splice(index, 1);
    saveCart(cart, false);
    showToast("Item removed from Shopping Bag.", "info");
    renderCartPage();
  }

  function clearCart() {
    saveCart([], false);
  }

  function getCartTotals() {
    const cart = getCart();
    const { getProductById } = window.EthnicEditData;

    const detailedItems = cart.map((item, index) => {
      const product = getProductById(item.id);
      const lineTotal = product.price * item.qty;
      return {
        ...item,
        index,
        product,
        lineTotal
      };
    });

    const subtotal = detailedItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const deliveryFee =
      subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
    const grandTotal = subtotal + deliveryFee;

    return {
      items: detailedItems,
      subtotal,
      deliveryFee,
      grandTotal,
      freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal)
    };
  }

  function renderCartPage() {
    const root = document.getElementById("cart-page-root");
    if (!root) return;

    const { formatINR } = window.EthnicEditData;
    const { items, subtotal, deliveryFee, grandTotal, freeShippingRemaining } = getCartTotals();

    if (!items.length) {
      root.innerHTML = `
        <div class="empty-state">
          <h3>Your Shopping Bag Is Empty</h3>
          <p>Explore our handcrafted sarees, designer suits, kurtis, and bridal lehengas to curate your wardrobe.</p>
          <a href="shop.html" class="btn btn-primary">Continue Shopping</a>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="cart-layout">
        <div class="cart-items-list">
          ${items
            .map(
              (entry) => `
              <article class="cart-item">
                <a href="product-details.html?id=${encodeURIComponent(entry.product.id)}" class="cart-item-img">
                  <img src="${entry.product.images[0]}" alt="${escapeHTML(entry.product.name)}">
                </a>
                <div>
                  <span class="product-card-category">${escapeHTML(entry.product.category)}</span>
                  <h3 class="cart-item-title">
                    <a href="product-details.html?id=${encodeURIComponent(entry.product.id)}">${escapeHTML(entry.product.name)}</a>
                  </h3>
                  <p class="cart-item-meta">
                    Size: <strong>${escapeHTML(entry.size)}</strong> &bull;
                    Colour: <strong>${escapeHTML(entry.color)}</strong> &bull;
                    Unit Price: ${formatINR(entry.product.price)}
                  </p>
                  <div class="qty-control" aria-label="Quantity selector">
                    <button type="button" class="qty-btn" data-qty-dec="${entry.index}" aria-label="Decrease quantity">&minus;</button>
                    <span class="qty-value">${entry.qty}</span>
                    <button type="button" class="qty-btn" data-qty-inc="${entry.index}" aria-label="Increase quantity">+</button>
                  </div>
                </div>
                <div class="cart-item-actions">
                  <span class="cart-item-subtotal">${formatINR(entry.lineTotal)}</span>
                  <button type="button" class="remove-link-btn" data-cart-remove="${entry.index}">Remove</button>
                </div>
              </article>
            `
            )
            .join("")}
        </div>

        <aside class="surface-card summary-card">
          <h2>Order Summary</h2>
          <div class="free-shipping-bar">
            ${
              freeShippingRemaining === 0
                ? "<strong>Complimentary Delivery Unlocked!</strong> Your order qualifies for free pan-India shipping."
                : `Add <strong>${formatINR(freeShippingRemaining)}</strong> more to unlock complimentary pan-India shipping.`
            }
          </div>
          <div class="summary-row">
            <span>Subtotal (${items.reduce((s, i) => s + i.qty, 0)} items)</span>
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
          <div style="display:grid; gap:0.75rem; margin-top:1.5rem;">
            <a href="checkout.html" class="btn btn-primary btn-lg btn-block">Proceed to Checkout</a>
            <a href="shop.html" class="btn btn-outline btn-block">Continue Shopping</a>
          </div>
        </aside>
      </div>
    `;

    root.querySelectorAll("[data-qty-dec]").forEach((btn) => {
      btn.addEventListener("click", () => updateQuantity(Number(btn.getAttribute("data-qty-dec")), -1));
    });
    root.querySelectorAll("[data-qty-inc]").forEach((btn) => {
      btn.addEventListener("click", () => updateQuantity(Number(btn.getAttribute("data-qty-inc")), 1));
    });
    root.querySelectorAll("[data-cart-remove]").forEach((btn) => {
      btn.addEventListener("click", () => removeItem(Number(btn.getAttribute("data-cart-remove"))));
    });
  }

  document.addEventListener("DOMContentLoaded", renderCartPage);

  return {
    getCart,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    getCartTotals,
    renderCartPage
  };
})();
