/* ==========================================================================
   THE ETHNIC EDIT - Core UI, Navigation, Animations & Shared Components
   ========================================================================== */

window.EthnicEditApp = (() => {
  const STORAGE_KEYS = {
    CART: "tee_cart_v1",
    WISHLIST: "tee_wishlist_v1",
    CURRENT_USER: "tee_user_v1",
    USERS: "tee_users_v1",
    ORDERS: "tee_orders_v1",
    NEWSLETTER: "tee_newsletter_v1",
    CONTACTS: "tee_contacts_v1"
  };

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.warn("Storage read error:", err);
      return fallback;
    }
  }

  // Saves to this browser. For a signed-in customer, the cart and wishlist
  // are also saved to their account in the database (pass sync=false to skip).
  function writeStorage(key, value, sync = true) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn("Storage write error:", err);
    }
    if (sync && (key === STORAGE_KEYS.CART || key === STORAGE_KEYS.WISHLIST)) {
      saveToAccount(key);
    }
  }

  /* ---------- Talking to the server (server.js) ---------- */
  // False when a page is opened straight from Finder (file://).
  const HAS_SERVER = window.location.protocol.startsWith("http");

  async function apiRequest(path, { method = "GET", body, keepalive = false } = {}) {
    const res = await fetch(path, {
      method,
      credentials: "same-origin",
      keepalive,
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // Sends saves one after another, always with the newest list.
  const saveQueue = {};
  function saveToAccount(key) {
    if (!HAS_SERVER || !readStorage(STORAGE_KEYS.CURRENT_USER, null)) return;
    const path = key === STORAGE_KEYS.CART ? "/api/cart" : "/api/wishlist";
    saveQueue[key] = (saveQueue[key] || Promise.resolve())
      .then(() => apiRequest(path, { method: "PUT", body: { items: readStorage(key, []) }, keepalive: true }))
      .catch((err) => {
        console.warn("Could not save to your account:", err);
        if (err.status === 401) refreshSession();
      });
  }

  // Puts the account's saved cart/wishlist into this browser, then redraws.
  function applyAccountItems(cart, wishlist) {
    const changed =
      JSON.stringify(readStorage(STORAGE_KEYS.CART, [])) !== JSON.stringify(cart) ||
      JSON.stringify(readStorage(STORAGE_KEYS.WISHLIST, [])) !== JSON.stringify(wishlist);
    writeStorage(STORAGE_KEYS.CART, cart, false);
    writeStorage(STORAGE_KEYS.WISHLIST, wishlist, false);
    updateHeaderBadges();
    if (changed) {
      window.EthnicEditCart?.renderCartPage();
      window.EthnicEditWishlist?.renderWishlistPage();
      window.EthnicEditCheckout?.renderCheckoutPage();
    }
  }

  // Checks with the server who is signed in (the cookie is the real proof;
  // the copy in localStorage is only for showing the name quickly).
  async function refreshSession() {
    if (!HAS_SERVER) return;
    try {
      const me = await apiRequest("/api/me");
      if (!me.user) {
        if (readStorage(STORAGE_KEYS.CURRENT_USER, null)) {
          localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
          syncAccountLink();
        }
        return;
      }
      const wasSignedIn = Boolean(readStorage(STORAGE_KEYS.CURRENT_USER, null));
      writeStorage(STORAGE_KEYS.CURRENT_USER, me.user, false);
      syncAccountLink();
      if (!wasSignedIn) window.EthnicEditAuth?.renderMyOrdersPage();
      applyAccountItems(me.cart, me.wishlist);
    } catch (err) {
      console.warn("Could not reach the server:", err);
    }
  }

  /* ---------- Toast Notification ---------- */
  function showToast(message, type = "info") {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span>${escapeHTML(message)}</span>
      <button type="button" class="toast-close" aria-label="Close notification">&times;</button>
    `;

    const closeBtn = toast.querySelector(".toast-close");
    closeBtn.addEventListener("click", () => toast.remove());
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, 3600);
  }

  /* ---------- Large thank-you message (centre of the screen) ---------- */
  function showThankYou({ name, email }) {
    document.querySelector(".thankyou-backdrop")?.remove();
    const lastFocus = document.activeElement;

    const backdrop = document.createElement("div");
    backdrop.className = "thankyou-backdrop";
    backdrop.innerHTML = `
      <div class="thankyou-card" role="dialog" aria-modal="true" aria-labelledby="thankyou-title">
        <button type="button" class="thankyou-close-x" data-thankyou-close aria-label="Close">&times;</button>
        <img class="thankyou-logo" src="IMAGES/brand-circle.png" alt="">
        <div class="thankyou-check" aria-hidden="true">&#10003;</div>
        <span class="eyebrow">Enquiry Received</span>
        <h2 class="thankyou-title" id="thankyou-title">Thank You, ${escapeHTML(name)}!</h2>
        <p class="thankyou-text">
          Your message has reached our atelier. A member of our styling team will get back to you
          within <strong>24 hours</strong>.
        </p>
        <p class="thankyou-sub">We'll reply to <strong>${escapeHTML(email)}</strong></p>
        <div class="thankyou-actions">
          <a href="shop.html" class="btn btn-primary">Continue Shopping</a>
          <button type="button" class="btn btn-outline" data-thankyou-close>Close</button>
        </div>
      </div>
    `;

    function close() {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      document.body.style.overflow = "";
      lastFocus?.focus?.();
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.closest("[data-thankyou-close]")) close();
    });
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    document.body.appendChild(backdrop);
    backdrop.querySelector(".btn-outline").focus();
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ---------- Header Badges & User State ---------- */
  function updateHeaderBadges(animateCart = false) {
    const { findProduct } = window.EthnicEditData;
    const cart = readStorage(STORAGE_KEYS.CART, []).filter((item) => findProduct(item?.id));
    const wishlist = readStorage(STORAGE_KEYS.WISHLIST, []).filter((id) => findProduct(id));
    const cartCount = cart.reduce((sum, item) => sum + (item.qty || 1), 0);
    const wishCount = wishlist.length;

    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = cartCount;
      el.classList.toggle("empty", cartCount === 0);
      if (animateCart) {
        el.classList.remove("bump");
        void el.offsetWidth;
        el.classList.add("bump");
      }
    });

    document.querySelectorAll("[data-wishlist-count]").forEach((el) => {
      el.textContent = wishCount;
      el.classList.toggle("empty", wishCount === 0);
    });
  }

  function syncAccountLink() {
    const user = readStorage(STORAGE_KEYS.CURRENT_USER, null);
    document.querySelectorAll("[data-account-pill]").forEach((link) => {
      const label = link.querySelector(".account-label");
      if (user && user.name) {
        link.href = "my-orders.html";
        if (label) label.textContent = user.name.split(" ")[0];
        link.setAttribute("title", `Signed in as ${user.name} — View My Orders`);
      } else {
        link.href = "login.html";
        if (label) label.textContent = "Sign In";
        link.setAttribute("title", "Customer Login");
      }
    });
  }

  /* ---------- Reusable Product Card HTML ---------- */
  function renderProductCard(product, delayIndex = 0) {
    const wishlist = readStorage(STORAGE_KEYS.WISHLIST, []);
    const isWishlisted = wishlist.includes(product.id);
    const { formatINR } = window.EthnicEditData;
    const delayClass = delayIndex ? `reveal-delay-${Math.min(delayIndex, 4)}` : "";

    return `
      <article class="product-card reveal ${delayClass}" data-product-id="${product.id}">
        <div class="product-card-media">
          <a href="product-details.html?id=${encodeURIComponent(product.id)}" aria-label="View ${escapeHTML(product.name)}">
            <img src="${product.images[0]}" alt="${escapeHTML(product.name)}" loading="lazy">
          </a>
          <div class="product-badges">
            ${product.discountPercent ? `<span class="badge badge-discount">${product.discountPercent}% OFF</span>` : ""}
            ${product.badge ? `<span class="badge badge-tag">${escapeHTML(product.badge)}</span>` : ""}
          </div>
          <button
            type="button"
            class="wishlist-btn ${isWishlisted ? "active" : ""}"
            data-wishlist-toggle="${product.id}"
            aria-label="${isWishlisted ? "Remove from wishlist" : "Add to wishlist"}"
            aria-pressed="${isWishlisted}"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </button>
          <div class="product-card-quick">
            <button
              type="button"
              class="btn btn-primary btn-sm btn-block"
              data-quick-add="${product.id}"
            >
              Add to Bag
            </button>
          </div>
        </div>
        <div class="product-card-body">
          <span class="product-card-category">${escapeHTML(product.category)}</span>
          <h3 class="product-card-title">
            <a href="product-details.html?id=${encodeURIComponent(product.id)}">${escapeHTML(product.name)}</a>
          </h3>
          <p class="product-card-meta">${escapeHTML(product.fabric)}</p>
          <div class="product-price-row">
            <span class="price-current">${formatINR(product.price)}</span>
            ${product.originalPrice > product.price ? `<span class="price-original">${formatINR(product.originalPrice)}</span>` : ""}
          </div>
        </div>
      </article>
    `;
  }

  /* ---------- Delegated Global Card Actions ---------- */
  function bindGlobalActions() {
    document.addEventListener("click", (e) => {
      const wishBtn = e.target.closest("[data-wishlist-toggle]");
      if (wishBtn && window.EthnicEditWishlist) {
        const productId = wishBtn.getAttribute("data-wishlist-toggle");
        const added = window.EthnicEditWishlist.toggleWishlist(productId);
        document.querySelectorAll(`[data-wishlist-toggle="${productId}"]`).forEach((btn) => {
          btn.classList.toggle("active", added);
          btn.setAttribute("aria-pressed", String(added));
          btn.setAttribute("aria-label", added ? "Remove from wishlist" : "Add to wishlist");
        });
        return;
      }

      const addBtn = e.target.closest("[data-quick-add]");
      if (addBtn && window.EthnicEditCart) {
        const productId = addBtn.getAttribute("data-quick-add");
        const product = window.EthnicEditData.getProductById(productId);
        window.EthnicEditCart.addToCart(product.id, {
          size: product.sizes[0],
          color: product.colors[0].name,
          qty: 1
        });
      }
    });
  }

  /* ---------- Navigation, Sticky Header, Mobile Drawer & Search ---------- */
  // Offer popup: shows a moment after each page opens (not on checkout or
  // password pages, and not on the Anarkali page itself).
  function showOfferPopup() {
    const page = location.pathname.split("/").pop() || "index.html";
    const skip = ["checkout.html", "forgot-password.html", "reset-password.html", "login.html", "signup.html"];
    if (skip.includes(page)) return;
    if (new URLSearchParams(location.search).get("category") === "anarkali-suits") return;

    // Only once per visit: sessionStorage is cleared when the browser tab is closed.
    try {
      if (sessionStorage.getItem("tee_offer_seen")) return;
      sessionStorage.setItem("tee_offer_seen", "1");
    } catch {
      /* storage blocked: just show it */
    }

    setTimeout(() => {
      if (document.querySelector(".thankyou-backdrop, .offer-backdrop")) return;
      const lastFocus = document.activeElement;
      const backdrop = document.createElement("div");
      backdrop.className = "offer-backdrop";
      backdrop.innerHTML = `
        <div class="offer-card" role="dialog" aria-modal="true" aria-labelledby="offer-title">
          <button type="button" class="offer-close" data-offer-close aria-label="Close">&times;</button>
          <div class="offer-media">
            <img src="IMAGES/collection/emerald-anarkali.jpg" alt="Emerald green Anarkali suit with an ivory gota-embroidered dupatta">
            <span class="offer-stamp"><strong>50%</strong>OFF</span>
          </div>
          <div class="offer-body">
            <span class="offer-kicker">Limited Time Offer</span>
            <h2 class="offer-title" id="offer-title">Flat <em>50% Off</em><br>on Anarkali Suits</h2>
            <div class="offer-rule" aria-hidden="true"><span></span></div>
            <p class="offer-text">
              Floor-sweeping Anarkalis with hand embroidery, now at half price.
              The discount is already applied, no code needed.
            </p>
            <a href="shop.html?category=anarkali-suits" class="btn btn-primary offer-cta">Shop Anarkalis</a>
            <button type="button" class="offer-later" data-offer-close>Maybe later</button>
          </div>
        </div>
      `;

      function close() {
        if (!backdrop.isConnected || backdrop.classList.contains("is-closing")) return;
        document.removeEventListener("keydown", onKey);
        backdrop.classList.add("is-closing");
        document.body.style.overflow = "";
        setTimeout(() => backdrop.remove(), 250);
        lastFocus?.focus?.();
      }
      function onKey(e) {
        if (e.key === "Escape") close();
      }
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop || e.target.closest("[data-offer-close]")) close();
      });
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
      document.body.appendChild(backdrop);
      backdrop.querySelector(".offer-cta").focus();

      // Close on its own after 5 seconds, unless the visitor is pointing at it.
      let autoClose = setTimeout(close, 5000);
      const card = backdrop.querySelector(".offer-card");
      card.addEventListener("mouseenter", () => clearTimeout(autoClose));
      card.addEventListener("mouseleave", () => { autoClose = setTimeout(close, 2500); });
    }, 500);
  }

  // Rotating quotes in the thin bar at the very top of each page.
  function initQuoteBar() {
    const el = document.querySelector("[data-quote]");
    if (!el) return;
    const quotes = [
      "Elegance is not about being noticed, it\u2019s about being remembered.",
      "Wear your roots with pride, every thread tells a story.",
      "A Punjabi suit never goes out of style. It only grows more graceful.",
      "Tradition in every stitch, confidence in every step.",
      "Simplicity is the keynote of all true elegance.",
      "Dress like the queen of your own story."
    ];
    let i = 0;
    setInterval(() => {
      el.classList.add("is-fading");
      setTimeout(() => {
        i = (i + 1) % quotes.length;
        el.textContent = "\u201C" + quotes[i] + "\u201D";
        el.classList.remove("is-fading");
      }, 350);
    }, 3000);
  }

  function initNavigation() {
    const header = document.querySelector(".site-header");
    if (header) {
      window.addEventListener(
        "scroll",
        () => {
          header.classList.toggle("scrolled", window.scrollY > 24);
        },
        { passive: true }
      );
    }

    // Active nav highlight
    const currentFile = window.location.pathname.split("/").pop() || "index.html";
    const isNewArrivals = currentFile === "shop.html" && new URLSearchParams(window.location.search).get("new") === "1";
    document.querySelectorAll(".nav-link, .mobile-drawer-links a").forEach((link) => {
      const href = link.getAttribute("href");
      if (isNewArrivals ? href === "shop.html?new=1" : href === currentFile) {
        link.classList.add("active");
      }
    });

    // Search drawer toggle
    const searchToggle = document.querySelector("[data-search-toggle]");
    const searchDrawer = document.getElementById("header-search-drawer");
    const searchForm = document.getElementById("header-search-form");

    if (searchToggle && searchDrawer) {
      searchToggle.addEventListener("click", () => {
        const isOpen = searchDrawer.classList.toggle("open");
        searchToggle.setAttribute("aria-expanded", String(isOpen));
        if (isOpen) {
          const input = searchDrawer.querySelector("input");
          if (input) setTimeout(() => input.focus(), 120);
        }
      });
    }

    if (searchForm) {
      searchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = (searchForm.querySelector("input")?.value || "").trim();
        window.location.href = q ? `shop.html?q=${encodeURIComponent(q)}` : "shop.html";
      });
    }

    // Mobile drawer
    const openBtn = document.querySelector("[data-mobile-open]");
    const closeBtn = document.querySelector("[data-mobile-close]");
    const drawer = document.getElementById("mobile-nav-drawer");
    const backdrop = document.getElementById("mobile-nav-backdrop");

    function setDrawer(open) {
      if (!drawer || !backdrop) return;
      drawer.classList.toggle("open", open);
      backdrop.classList.toggle("open", open);
      drawer.setAttribute("aria-hidden", String(!open));
      document.body.style.overflow = open ? "hidden" : "";
    }

    if (openBtn) openBtn.addEventListener("click", () => setDrawer(true));
    if (closeBtn) closeBtn.addEventListener("click", () => setDrawer(false));
    if (backdrop) backdrop.addEventListener("click", () => setDrawer(false));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setDrawer(false);
    });
  }

  /* ---------- Scroll Reveal Observer ---------- */
  function initScrollReveal(root = document) {
    const targets = root.querySelectorAll(".reveal:not(.revealed)");
    if (!targets.length) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );

    targets.forEach((el) => observer.observe(el));
  }

  /* ---------- Back to Top Button ---------- */
  function initBackToTop() {
    let btn = document.getElementById("back-to-top");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "back-to-top";
      btn.type = "button";
      btn.className = "back-to-top";
      btn.setAttribute("aria-label", "Scroll back to top");
      btn.innerHTML = "&#8593;";
      document.body.appendChild(btn);
    }

    window.addEventListener(
      "scroll",
      () => {
        btn.classList.toggle("visible", window.scrollY > 420);
      },
      { passive: true }
    );

    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ---------- Home Page Initialization ---------- */
  function initHomePage() {
    const heroSlides = document.querySelectorAll(".hero-slide");
    const heroDots = document.querySelectorAll(".hero-dot");
    if (heroSlides.length > 1) {
      let current = 0;
      const showSlide = (idx) => {
        current = (idx + heroSlides.length) % heroSlides.length;
        heroSlides.forEach((s, i) => s.classList.toggle("active", i === current));
        heroDots.forEach((d, i) => d.classList.toggle("active", i === current));
      };
      heroDots.forEach((dot, idx) => dot.addEventListener("click", () => showSlide(idx)));
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!prefersReduced) {
        setInterval(() => showSlide(current + 1), 5800);
      }
    }

    const { CATEGORIES, PRODUCTS, TESTIMONIALS } = window.EthnicEditData;

    const categoryGrid = document.getElementById("home-category-grid");
    if (categoryGrid) {
      categoryGrid.innerHTML = CATEGORIES.map((cat, idx) => {
        const count = PRODUCTS.filter((p) => p.categorySlug === cat.id).length;
        return `
          <a href="shop.html?category=${cat.id}" class="category-card reveal reveal-delay-${(idx % 3) + 1}">
            <img src="${cat.image}" alt="${escapeHTML(cat.name)}" loading="lazy">
            <div class="category-card-overlay">
              <span class="category-card-count">${count} Curated Pieces</span>
              <h3 class="category-card-title">${escapeHTML(cat.name)}</h3>
              <span class="category-card-link">Explore Collection &rarr;</span>
            </div>
          </a>
        `;
      }).join("");
    }

    const newArrivalsGrid = document.getElementById("home-new-arrivals");
    if (newArrivalsGrid) {
      const arrivals = PRODUCTS.filter((p) => p.isNewArrival).slice(0, 4);
      newArrivalsGrid.innerHTML = arrivals.map((p, i) => renderProductCard(p, i + 1)).join("");
    }

    const bestSellersGrid = document.getElementById("home-best-sellers");
    if (bestSellersGrid) {
      const best = PRODUCTS.filter((p) => p.isBestSeller).slice(0, 4);
      bestSellersGrid.innerHTML = best.map((p, i) => renderProductCard(p, i + 1)).join("");
    }

    const testimonialsGrid = document.getElementById("home-testimonials");
    if (testimonialsGrid) {
      testimonialsGrid.innerHTML = TESTIMONIALS.map(
        (item, idx) => `
          <article class="testimonial-card reveal reveal-delay-${idx + 1}">
            <div>
              <div class="testimonial-stars" aria-label="5 out of 5 stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
              <p class="testimonial-quote">&ldquo;${escapeHTML(item.quote)}&rdquo;</p>
            </div>
            <div class="testimonial-author">
              <strong>${escapeHTML(item.author)}</strong>
              <span>${escapeHTML(item.location)}</span>
            </div>
          </article>
        `
      ).join("");
    }

    const newsletterForm = document.getElementById("newsletter-form");
    if (newsletterForm) {
      newsletterForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const emailInput = newsletterForm.querySelector("input[type='email']");
        const email = (emailInput?.value || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showToast("Please enter a valid email address.", "error");
          return;
        }
        if (!HAS_SERVER) {
          showToast("Start the server (npm start) to subscribe.", "error");
          return;
        }
        apiRequest("/api/newsletter", { method: "POST", body: { email } })
          .then(() => {
            newsletterForm.reset();
            showToast("Welcome to The Ethnic Edit Private List.", "success");
          })
          .catch((err) => showToast(err.message, "error"));
      });
    }

    initScrollReveal();
  }

  /* ---------- Collections Page Initialization ---------- */
  function initCollectionsPage() {
    const container = document.getElementById("collections-showcase");
    if (!container) return;

    const { CATEGORIES } = window.EthnicEditData;
    container.innerHTML = CATEGORIES.map((cat, idx) => `
      <article id="${cat.id}" class="collection-band reveal ${idx % 2 === 1 ? "reverse" : ""}">
        <div class="collection-band-media">
          <img src="${cat.image}" alt="${escapeHTML(cat.name)}" loading="lazy">
        </div>
        <div class="collection-band-content">
          <span class="eyebrow">Collection 0${idx + 1}</span>
          <h2>${escapeHTML(cat.name)}</h2>
          <p class="text-muted"><strong>${escapeHTML(cat.tagline)}</strong></p>
          <p>${escapeHTML(cat.description)}</p>
          <div class="collection-highlights">
            ${cat.highlights.map((h) => `<span class="collection-chip">${escapeHTML(h)}</span>`).join("")}
          </div>
          <a href="shop.html?category=${cat.id}" class="btn btn-primary">Shop ${escapeHTML(cat.name)}</a>
        </div>
      </article>
    `).join("");

    initScrollReveal();
  }

  /* ---------- Shop Page Initialization ---------- */
  function initShopPage() {
    const grid = document.getElementById("shop-products-grid");
    if (!grid) return;

    const { PRODUCTS, CATEGORIES, formatINR } = window.EthnicEditData;
    const params = new URLSearchParams(window.location.search);

    const state = {
      category: params.get("category") || "all",
      query: params.get("q") || "",
      newOnly: params.get("new") === "1",
      maxPrice: 50000,
      sort: "featured"
    };

    const catContainer = document.getElementById("filter-categories");
    const priceSlider = document.getElementById("price-range-slider");
    const priceLabel = document.getElementById("price-range-value");
    const searchInput = document.getElementById("shop-search-input");
    const searchClear = document.getElementById("shop-search-clear");
    const sortSelect = document.getElementById("shop-sort-select");
    const resultsCount = document.getElementById("shop-results-count");
    const resetBtn = document.getElementById("filter-reset-btn");
    const mobileFilterBtn = document.getElementById("mobile-filter-toggle");
    const sidebar = document.getElementById("shop-sidebar");

    if (searchInput && state.query) searchInput.value = state.query;

    // Opened from "New Arrivals" in the menu: show only new pieces.
    if (state.newOnly) {
      const title = document.querySelector(".page-banner h1, main h1");
      if (title) title.textContent = "New Arrivals";
      document.title = "New Arrivals | The Ethnic Edit";
    }

    function renderCategoryButtons() {
      if (!catContainer) return;
      const items = [{ id: "all", name: "All Categories" }, ...CATEGORIES];
      catContainer.innerHTML = items
        .map((c) => {
          const count =
            c.id === "all"
              ? PRODUCTS.length
              : PRODUCTS.filter((p) => p.categorySlug === c.id).length;
          return `
            <button
              type="button"
              class="filter-option-btn ${state.category === c.id ? "active" : ""}"
              data-filter-category="${c.id}"
            >
              <span>${escapeHTML(c.name)}</span>
              <span>(${count})</span>
            </button>
          `;
        })
        .join("");

      catContainer.querySelectorAll("[data-filter-category]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.category = btn.getAttribute("data-filter-category");
          renderCategoryButtons();
          applyFilters();
        });
      });
    }

    function applyFilters() {
      let filtered = PRODUCTS.filter((p) => {
        const matchCat = state.category === "all" || p.categorySlug === state.category;
        const matchPrice = p.price <= state.maxPrice;
        const q = state.query.toLowerCase();
        const matchQuery =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.craft.toLowerCase().includes(q);
        const matchNew = !state.newOnly || p.isNewArrival;
        return matchCat && matchPrice && matchQuery && matchNew;
      });

      if (state.sort === "price-asc") {
        filtered.sort((a, b) => a.price - b.price);
      } else if (state.sort === "price-desc") {
        filtered.sort((a, b) => b.price - a.price);
      } else if (state.sort === "discount") {
        filtered.sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0));
      } else if (state.sort === "rating") {
        filtered.sort((a, b) => b.rating - a.rating);
      } else {
        filtered.sort((a, b) => Number(b.featured) - Number(a.featured));
      }

      if (resultsCount) {
        resultsCount.textContent = `Showing ${filtered.length} of ${PRODUCTS.length} pieces`;
      }

      if (!filtered.length) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <h3>No Pieces Match Your Filters</h3>
            <p>Try widening your price ceiling or clearing the search term to view our full couture edit.</p>
            <button type="button" class="btn btn-primary" id="empty-reset-btn">Reset All Filters</button>
          </div>
        `;
        document.getElementById("empty-reset-btn")?.addEventListener("click", resetFilters);
        return;
      }

      grid.innerHTML = filtered.map((p, i) => renderProductCard(p, i % 3)).join("");
      initScrollReveal(grid);
    }

    function resetFilters() {
      state.newOnly = false;
      state.category = "all";
      state.query = "";
      state.maxPrice = 50000;
      state.sort = "featured";
      if (searchInput) searchInput.value = "";
      if (priceSlider) priceSlider.value = "50000";
      if (priceLabel) priceLabel.textContent = `Up to ${formatINR(50000)}`;
      if (sortSelect) sortSelect.value = "featured";
      renderCategoryButtons();
      applyFilters();
    }

    if (priceSlider) {
      priceSlider.addEventListener("input", () => {
        state.maxPrice = Number(priceSlider.value);
        if (priceLabel) priceLabel.textContent = `Up to ${formatINR(state.maxPrice)}`;
        applyFilters();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.query = searchInput.value.trim();
        applyFilters();
      });
    }

    if (searchClear && searchInput) {
      searchClear.addEventListener("click", () => {
        searchInput.value = "";
        state.query = "";
        applyFilters();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", () => {
        state.sort = sortSelect.value;
        applyFilters();
      });
    }

    if (resetBtn) resetBtn.addEventListener("click", resetFilters);
    if (mobileFilterBtn && sidebar) {
      mobileFilterBtn.addEventListener("click", () => sidebar.classList.toggle("open"));
    }

    renderCategoryButtons();
    applyFilters();
  }

  /* ---------- Product Details Page Initialization ---------- */
  function initProductDetailsPage() {
    const root = document.getElementById("product-detail-root");
    if (!root) return;

    const { getProductById, getRelatedProducts, formatINR } = window.EthnicEditData;
    const params = new URLSearchParams(window.location.search);
    const product = getProductById(params.get("id"));

    document.title = `${product.name} | The Ethnic Edit`;

    const breadcrumbCurrent = document.getElementById("pd-breadcrumb-name");
    if (breadcrumbCurrent) breadcrumbCurrent.textContent = product.name;

    let selectedSize = product.sizes[0];
    let selectedColor = product.colors[0].name;
    const wishlist = readStorage(STORAGE_KEYS.WISHLIST, []);
    const isWishlisted = wishlist.includes(product.id);

    root.innerHTML = `
      <div class="product-gallery reveal revealed">
        <div class="gallery-main-frame">
          <img id="pd-main-img" src="${product.images[0]}" alt="${escapeHTML(product.name)}">
          ${product.discountPercent ? `<span class="badge badge-discount" style="position:absolute;top:1rem;left:1rem;">${product.discountPercent}% OFF</span>` : ""}
        </div>
        <div class="gallery-thumbs">
          ${product.images
            .map(
              (src, idx) => `
              <button type="button" class="gallery-thumb ${idx === 0 ? "active" : ""}" data-thumb-src="${src}" aria-label="View angle ${idx + 1}">
                <img src="${src}" alt="${escapeHTML(product.name)} view ${idx + 1}">
              </button>
            `
            )
            .join("")}
        </div>
      </div>

      <div class="product-info-panel reveal revealed">
        <div class="product-sku-row">
          <span>${escapeHTML(product.category)}</span>
          <span>SKU: ${escapeHTML(product.sku)}</span>
        </div>
        <h1 class="product-detail-title">${escapeHTML(product.name)}</h1>
        <div class="product-rating-row">
          <span class="rating-stars">&#9733;&#9733;&#9733;&#9733;&#9733;</span>
          <span>${product.rating.toFixed(1)} (${product.reviewsCount} verified boutique reviews)</span>
        </div>

        <div class="product-detail-price">
          <span class="price-current">${formatINR(product.price)}</span>
          <span class="price-original">${formatINR(product.originalPrice)}</span>
          <span class="price-save">Save ${formatINR(product.originalPrice - product.price)}</span>
        </div>

        <p style="margin-bottom: 1.5rem; color: var(--text-muted);">${escapeHTML(product.description)}</p>

        <div class="product-option-block">
          <div class="option-header">
            <span>Select Size</span>
            <span class="text-muted" id="pd-selected-size">${escapeHTML(selectedSize)}</span>
          </div>
          <div class="size-pills">
            ${product.sizes
              .map(
                (sz, i) => `
                <button type="button" class="size-pill ${i === 0 ? "active" : ""}" data-size-value="${escapeHTML(sz)}">${escapeHTML(sz)}</button>
              `
              )
              .join("")}
          </div>
        </div>

        <div class="product-option-block">
          <div class="option-header">
            <span>Select Colour</span>
            <span class="text-muted" id="pd-selected-color">${escapeHTML(selectedColor)}</span>
          </div>
          <div class="color-swatches">
            ${product.colors
              .map(
                (col, i) => `
                <button type="button" class="color-swatch-btn ${i === 0 ? "active" : ""}" data-color-value="${escapeHTML(col.name)}">
                  <span class="swatch-dot" style="background-color:${col.hex};"></span>
                  <span>${escapeHTML(col.name)}</span>
                </button>
              `
              )
              .join("")}
          </div>
        </div>

        <div class="product-cta-stack">
          <button type="button" class="btn btn-primary btn-lg" id="pd-add-to-cart">Add to Shopping Bag</button>
          <button type="button" class="btn btn-secondary btn-lg" id="pd-buy-now">Buy Now</button>
          <button
            type="button"
            class="btn btn-outline product-wishlist-wide"
            data-wishlist-toggle="${product.id}"
            aria-pressed="${isWishlisted}"
          >
            ${isWishlisted ? "Saved in Wishlist" : "Save to Wishlist"}
          </button>
        </div>

        <div class="product-specs-list">
          <div class="spec-row">
            <span class="spec-label">Fabric</span>
            <span>${escapeHTML(product.fabric)}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Craftsmanship</span>
            <span>${escapeHTML(product.craft)}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Care</span>
            <span>${escapeHTML(product.care)}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Availability</span>
            <span>In Stock (${product.stock} pieces ready for dispatch)</span>
          </div>
        </div>
      </div>
    `;

    // Thumbnail switching
    const mainImg = document.getElementById("pd-main-img");
    root.querySelectorAll("[data-thumb-src]").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        root.querySelectorAll("[data-thumb-src]").forEach((t) => t.classList.remove("active"));
        thumb.classList.add("active");
        if (mainImg) mainImg.src = thumb.getAttribute("data-thumb-src");
      });
    });

    // Size switching
    root.querySelectorAll("[data-size-value]").forEach((btn) => {
      btn.addEventListener("click", () => {
        root.querySelectorAll("[data-size-value]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedSize = btn.getAttribute("data-size-value");
        document.getElementById("pd-selected-size").textContent = selectedSize;
      });
    });

    // Color switching
    root.querySelectorAll("[data-color-value]").forEach((btn) => {
      btn.addEventListener("click", () => {
        root.querySelectorAll("[data-color-value]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedColor = btn.getAttribute("data-color-value");
        document.getElementById("pd-selected-color").textContent = selectedColor;
      });
    });

    // Add to Cart & Buy Now
    document.getElementById("pd-add-to-cart")?.addEventListener("click", () => {
      window.EthnicEditCart.addToCart(product.id, { size: selectedSize, color: selectedColor, qty: 1 });
    });

    document.getElementById("pd-buy-now")?.addEventListener("click", () => {
      window.EthnicEditCart.addToCart(product.id, { size: selectedSize, color: selectedColor, qty: 1 }, true);
      window.location.href = "checkout.html";
    });

    // Update wishlist button text dynamically
    const pdWishBtn = root.querySelector(`[data-wishlist-toggle="${product.id}"]`);
    pdWishBtn?.addEventListener("click", () => {
      setTimeout(() => {
        const nowActive = pdWishBtn.classList.contains("active");
        pdWishBtn.textContent = nowActive ? "Saved in Wishlist" : "Save to Wishlist";
      }, 0);
    });

    // Related products
    const relatedContainer = document.getElementById("related-products-grid");
    if (relatedContainer) {
      const related = getRelatedProducts(product, 4);
      relatedContainer.innerHTML = related.map((p, i) => renderProductCard(p, i + 1)).join("");
      initScrollReveal(relatedContainer);
    }
  }

  /* ---------- Contact & FAQ Initializers ---------- */
  function initContactPage() {
    const form = document.getElementById("contact-form");
    if (!form) return;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = form.querySelector("#contact-name").value.trim();
      const email = form.querySelector("#contact-email").value.trim();
      const subject = form.querySelector("#contact-subject").value.trim();
      const message = form.querySelector("#contact-message").value.trim();

      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 8) {
        showToast("Please complete your name, a valid email, and your inquiry.", "error");
        return;
      }

      if (!HAS_SERVER) {
        showToast("Start the server (npm start) to send your inquiry.", "error");
        return;
      }
      const sendBtn = form.querySelector("button[type='submit']");
      const btnLabel = sendBtn.textContent;
      sendBtn.disabled = true;
      sendBtn.textContent = "Sending...";
      apiRequest("/api/contact", { method: "POST", body: { name, email, subject, message } })
        .then(() => {
          form.reset();
          showThankYou({ name: name.split(" ")[0], email });
        })
        .catch((err) => showToast(err.message, "error"))
        .finally(() => {
          sendBtn.disabled = false;
          sendBtn.textContent = btnLabel;
        });
    });
  }

  function initFaqPage() {
    const triggers = document.querySelectorAll(".accordion-trigger");
    triggers.forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = btn.closest(".accordion-item");
        const isOpen = item.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(isOpen));
      });
    });

    const tabs = document.querySelectorAll("[data-faq-filter]");
    const items = document.querySelectorAll(".accordion-item");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const filter = tab.getAttribute("data-faq-filter");
        items.forEach((item) => {
          const cat = item.getAttribute("data-faq-category");
          item.style.display = filter === "all" || cat === filter ? "block" : "none";
        });
      });
    });
  }

  /* ---------- Bootstrap ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    initNavigation();
    bindGlobalActions();
    updateHeaderBadges();
    syncAccountLink();
    initBackToTop();
    initQuoteBar();
    initScrollReveal();

    initHomePage();
    initCollectionsPage();
    initShopPage();
    initProductDetailsPage();
    initContactPage();
    initFaqPage();
    showOfferPopup();

    // The old demo kept passwords in plain text here; real accounts live on the server now.
    localStorage.removeItem(STORAGE_KEYS.USERS);
    refreshSession();
  });

  return {
    STORAGE_KEYS,
    readStorage,
    writeStorage,
    HAS_SERVER,
    apiRequest,
    applyAccountItems,
    showToast,
    escapeHTML,
    updateHeaderBadges,
    syncAccountLink,
    renderProductCard,
    initScrollReveal
  };
})();
