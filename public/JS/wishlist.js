/* ==========================================================================
   THE ETHNIC EDIT - Wishlist Persistence & Wishlist Page Controller
   ========================================================================== */

window.EthnicEditWishlist = (() => {
  const { STORAGE_KEYS, readStorage, writeStorage, showToast, updateHeaderBadges, escapeHTML, initScrollReveal } =
    window.EthnicEditApp;

  // Products that are no longer sold are ignored.
  function getWishlist() {
    const { findProduct } = window.EthnicEditData;
    return readStorage(STORAGE_KEYS.WISHLIST, []).filter((id) => findProduct(id));
  }

  function toggleWishlist(productId) {
    const list = getWishlist();
    const index = list.indexOf(productId);
    let added = false;

    if (index === -1) {
      list.push(productId);
      added = true;
      showToast("Added to your Wishlist.", "success");
    } else {
      list.splice(index, 1);
      showToast("Removed from your Wishlist.", "info");
    }

    writeStorage(STORAGE_KEYS.WISHLIST, list);
    updateHeaderBadges();
    return added;
  }

  function removeFromWishlist(productId) {
    const list = getWishlist().filter((id) => id !== productId);
    writeStorage(STORAGE_KEYS.WISHLIST, list);
    updateHeaderBadges();
  }

  function renderWishlistPage() {
    const container = document.getElementById("wishlist-grid");
    if (!container) return;

    const ids = getWishlist();
    const { PRODUCTS, formatINR } = window.EthnicEditData;
    const products = ids
      .map((id) => PRODUCTS.find((p) => p.id === id))
      .filter(Boolean);

    const countLabel = document.getElementById("wishlist-count-label");
    if (countLabel) {
      countLabel.textContent = `${products.length} saved ${products.length === 1 ? "piece" : "pieces"}`;
    }

    if (!products.length) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>Your Wishlist Is Empty</h3>
          <p>Tap the heart icon on any saree, suit, lehenga, or accessory to curate your personal boutique edit.</p>
          <a href="shop.html" class="btn btn-primary">Explore The Shop</a>
        </div>
      `;
      return;
    }

    container.innerHTML = products
      .map(
        (product, idx) => `
        <article class="product-card reveal reveal-delay-${(idx % 3) + 1}">
          <div class="product-card-media">
            <a href="product-details.html?id=${encodeURIComponent(product.id)}">
              <img src="${product.images[0]}" alt="${escapeHTML(product.name)}" loading="lazy">
            </a>
            ${product.discountPercent ? `<div class="product-badges"><span class="badge badge-discount">${product.discountPercent}% OFF</span></div>` : ""}
          </div>
          <div class="product-card-body">
            <span class="product-card-category">${escapeHTML(product.category)}</span>
            <h3 class="product-card-title">
              <a href="product-details.html?id=${encodeURIComponent(product.id)}">${escapeHTML(product.name)}</a>
            </h3>
            <p class="product-card-meta">${escapeHTML(product.fabric)}</p>
            <div class="product-price-row" style="margin-bottom: 1rem;">
              <span class="price-current">${formatINR(product.price)}</span>
              <span class="price-original">${formatINR(product.originalPrice)}</span>
            </div>
            <div style="display:grid; gap:0.55rem;">
              <button type="button" class="btn btn-primary btn-sm btn-block" data-wish-move="${product.id}">Move to Shopping Bag</button>
              <button type="button" class="btn btn-outline btn-sm btn-block" data-wish-remove="${product.id}">Remove</button>
            </div>
          </div>
        </article>
      `
      )
      .join("");

    container.querySelectorAll("[data-wish-move]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-wish-move");
        const prod = window.EthnicEditData.getProductById(id);
        window.EthnicEditCart.addToCart(id, {
          size: prod.sizes[0],
          color: prod.colors[0].name,
          qty: 1
        });
        removeFromWishlist(id);
        renderWishlistPage();
      });
    });

    container.querySelectorAll("[data-wish-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        removeFromWishlist(btn.getAttribute("data-wish-remove"));
        showToast("Removed from Wishlist.", "info");
        renderWishlistPage();
      });
    });

    initScrollReveal(container);
  }

  document.addEventListener("DOMContentLoaded", renderWishlistPage);

  return {
    getWishlist,
    toggleWishlist,
    removeFromWishlist,
    renderWishlistPage
  };
})();
