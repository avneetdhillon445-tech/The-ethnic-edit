/* ==========================================================================
   THE ETHNIC EDIT - Product Catalog & Boutique Data
   Live catalog comes from the database via /api/catalog.js (see server/).
   ========================================================================== */

window.EthnicEditData = (() => {
  // Starter catalog. `npm run db:setup` copies it into the database, and it is
  // also used if a page is opened straight from Finder (no server running).
  const SEED_CATEGORIES = [
    {
      id: "salwar-suits",
      name: "Salwar Suits",
      tagline: "Hand-Embroidered Kurtas with Classic Punjabi Salwars",
      description:
        "Timeless Punjabi salwar suits in rich silks, finished with hand-done zardozi, dabka and gota work, made for celebrations big and small.",
      image: "IMAGES/collection/ruby-red-zardozi.jpg",
      highlights: ["Hand Zardozi & Gota", "Pure Silk Blends", "Custom Fit Ready"]
    },
    {
      id: "anarkali-suits",
      name: "Anarkali Suits",
      tagline: "Flowing Kalidar Silhouettes with Heirloom Borders",
      description:
        "Floor-sweeping Anarkalis with generous flare, all-over buti work and heavy embroidered hems, paired with matching churidars and dupattas.",
      image: "IMAGES/collection/champagne-anarkali.jpg",
      highlights: ["All-Over Hand Embroidery", "Full Kalidar Flare", "Matching Dupatta"]
    },
    {
      id: "festive-suits",
      name: "Festive Suits & Dupattas",
      tagline: "Statement Dupattas, Jewel Tones & Gota Patti",
      description:
        "Celebration-ready suits in deep jewel tones with statement embroidered dupattas, perfect for weddings, sangeets and festive evenings.",
      image: "IMAGES/collection/royal-purple-gota.jpg",
      highlights: ["Embroidered Dupattas", "Jewel-Tone Silks", "Wedding Ready"]
    }
  ];

  const SEED_PRODUCTS = [
    {
      id: "tee-ruby-red-zardozi",
      name: "Ruby Red Zardozi Kurta & Salwar Set",
      category: "Salwar Suits",
      categorySlug: "salwar-suits",
      price: 8499,
      originalPrice: 9999,
      discountPercent: 15,
      badge: "Best Seller",
      isNewArrival: false,
      isBestSeller: true,
      featured: true,
      rating: 4.9,
      reviewsCount: 52,
      fabric: "Pure Silk Blend",
      craft: "Hand-Embroidered Zardozi & Dabka Paisleys",
      sizes: ["XS", "S", "M", "L", "XL"],
      colors: [{ name: "Ruby Red", hex: "#B0182C" }],
      images: [
        "IMAGES/collection/ruby-red-zardozi.jpg",
        "IMAGES/collection/ruby-red-zardozi-detail.jpg"
      ],
      description:
        "A flared ruby red kurta with a richly worked paisley yoke, scalloped sleeves and a heavily embroidered hem, paired with a buti-scattered salwar finished with an embroidered border.",
      care: "Dry clean only. Store folded in a muslin cloth.",
      sku: "TEE-SS-101",
      stock: 10
    },
    {
      id: "tee-rani-pink-emerald",
      name: "Rani Pink & Emerald Gota Salwar Suit",
      category: "Salwar Suits",
      categorySlug: "salwar-suits",
      price: 5999,
      originalPrice: 6999,
      discountPercent: 14,
      badge: "Handcrafted",
      isNewArrival: false,
      isBestSeller: true,
      featured: true,
      rating: 4.8,
      reviewsCount: 37,
      fabric: "Cotton Silk",
      craft: "Gota Patti Heart Motif & Border Work",
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      colors: [{ name: "Rani Pink & Emerald", hex: "#A0174F" }],
      images: [
        "IMAGES/collection/rani-pink-emerald.jpg",
        "IMAGES/collection/rani-pink-emerald-detail.jpg"
      ],
      description:
        "A classic Punjabi combination: a rani pink kurta with a gota patti placket and heart motif, an emerald green salwar with embroidered hems, and a flowing pink dupatta edged in green.",
      care: "Dry clean recommended. Iron on reverse.",
      sku: "TEE-SS-102",
      stock: 14
    },
    {
      id: "tee-emerald-embroidered-pants",
      name: "Emerald Green Suit with Embroidered Straight Pants",
      category: "Salwar Suits",
      categorySlug: "salwar-suits",
      price: 6999,
      originalPrice: 7999,
      discountPercent: 13,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.8,
      reviewsCount: 12,
      fabric: "Cotton Silk",
      craft: "Zari & Resham Buta Embroidery with Scalloped Hems",
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      colors: [{ name: "Emerald Green", hex: "#1F6B3A" }],
      images: [
        "IMAGES/collection/emerald-embroidered-pants.jpg",
        "IMAGES/collection/emerald-embroidered-pants-detail.jpg"
      ],
      description:
        "A rich emerald green kurta edged with a gold zari border, paired with straight pants finished in large hand-embroidered butas and scalloped hems. Lovely with silver juttis.",
      care: "Dry clean recommended. Iron on reverse.",
      sku: "TEE-SS-103",
      stock: 12
    },
    {
      id: "tee-champagne-anarkali",
      name: "Champagne Gold Embroidered Anarkali",
      category: "Anarkali Suits",
      categorySlug: "anarkali-suits",
      price: 5749,
      originalPrice: 11499,
      discountPercent: 50,
      badge: "50% Off",
      isNewArrival: false,
      isBestSeller: true,
      featured: true,
      rating: 5.0,
      reviewsCount: 41,
      fabric: "Silk Organza",
      craft: "All-Over Sequin Buti & Zari Border",
      sizes: ["XS", "S", "M", "L", "XL"],
      colors: [{ name: "Champagne Gold", hex: "#D9B48F" }],
      images: [
        "IMAGES/collection/champagne-anarkali.jpg",
        "IMAGES/collection/champagne-anarkali-detail.jpg"
      ],
      description:
        "A floor-length champagne Anarkali with a full kalidar flare, delicate all-over buti work and a wide hand-embroidered border, paired with an embroidered churidar and a striped tissue dupatta.",
      care: "Dry clean only. Store on a padded hanger.",
      sku: "TEE-AN-201",
      stock: 8
    },
    {
      id: "tee-royal-purple-gota",
      name: "Royal Purple Gota Yoke Suit with Dupatta",
      category: "Festive Suits & Dupattas",
      categorySlug: "festive-suits",
      price: 7499,
      originalPrice: 8999,
      discountPercent: 17,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.9,
      reviewsCount: 23,
      fabric: "Silk with Bandhani Print",
      craft: "Gota & Zari Yoke with Floral Embroidery",
      sizes: ["XS", "S", "M", "L", "XL"],
      colors: [{ name: "Royal Purple", hex: "#4B1F6F" }],
      images: [
        "IMAGES/collection/royal-purple-gota.jpg",
        "IMAGES/collection/royal-purple-gota-detail.jpg"
      ],
      description:
        "A deep purple silk suit with a sculpted gold gota yoke and pendant motif, embroidered cuffs edged in pink, scattered florals and a matching silk dupatta.",
      care: "Dry clean only.",
      sku: "TEE-FS-301",
      stock: 12
    },
    {
      id: "tee-crimson-seagreen-dupatta",
      name: "Crimson Silk Suit with Sea-Green Organza Dupatta",
      category: "Festive Suits & Dupattas",
      categorySlug: "festive-suits",
      price: 8999,
      originalPrice: 10499,
      discountPercent: 14,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.9,
      reviewsCount: 19,
      fabric: "Raw Silk & Organza",
      craft: "Gota Leaf, Resham Florals & Sequins",
      sizes: ["XS", "S", "M", "L", "XL"],
      colors: [{ name: "Crimson & Sea Green", hex: "#9E1B24" }],
      images: [
        "IMAGES/collection/crimson-seagreen-dupatta.jpg",
        "IMAGES/collection/crimson-seagreen-dupatta-detail.jpg"
      ],
      description:
        "A sleek crimson raw silk suit paired with a statement sea-green organza dupatta, worked all over with gota leaves, resham flowers and sequins, finished with a scalloped edge.",
      care: "Dry clean only. Fold the dupatta with tissue between layers.",
      sku: "TEE-FS-302",
      stock: 10
    },
    {
      id: "tee-saffron-patiala-olive",
      name: "Saffron Silk Patiala Suit with Olive Dupatta",
      category: "Salwar Suits",
      categorySlug: "salwar-suits",
      price: 7999,
      originalPrice: 9499,
      discountPercent: 16,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.9,
      reviewsCount: 9,
      fabric: "Pure Silk Blend",
      craft: "Embroidered Cuffs with Contrast Green Lining",
      sizes: ["XS", "S", "M", "L", "XL"],
      colors: [{ name: "Saffron & Olive", hex: "#D98A1F" }],
      images: [
        "IMAGES/collection/saffron-patiala-olive.jpg",
        "IMAGES/collection/saffron-patiala-olive-detail.jpg"
      ],
      description:
        "A glowing saffron silk kurta with a classic Patiala salwar, embroidered cuffs lined in emerald green, and a shimmering olive dupatta edged with delicate gota lace.",
      care: "Dry clean only.",
      sku: "TEE-SS-104",
      stock: 10
    },
    {
      id: "tee-gold-sharara-emerald",
      name: "Gold Sharara Suit with Emerald Embroidered Dupatta",
      category: "Festive Suits & Dupattas",
      categorySlug: "festive-suits",
      price: 9499,
      originalPrice: 10999,
      discountPercent: 14,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 5.0,
      reviewsCount: 7,
      fabric: "Satin Silk & Georgette",
      craft: "Heavy Zari & Sequin Dupatta, Embroidered Neckline",
      sizes: ["XS", "S", "M", "L", "XL"],
      colors: [{ name: "Gold & Emerald", hex: "#C9A54C" }],
      images: [
        "IMAGES/collection/gold-sharara-emerald.jpg",
        "IMAGES/collection/gold-sharara-emerald-detail.jpg"
      ],
      description:
        "A wedding-ready gold satin kurta and flared sharara, finished with an embroidered high neckline and a rich emerald dupatta worked all over in gold zari and sequins.",
      care: "Dry clean only. Store the dupatta folded with tissue.",
      sku: "TEE-FS-303",
      stock: 8
    },
    {
      id: "tee-mustard-ivory-salwar",
      name: "Mustard Embroidered Kurta with Ivory Salwar",
      category: "Salwar Suits",
      categorySlug: "salwar-suits",
      price: 6499,
      originalPrice: 7499,
      discountPercent: 13,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.8,
      reviewsCount: 11,
      fabric: "Raw Silk & Organza",
      craft: "Zari Yoke & Bell-Sleeve Embroidery",
      sizes: ["XS", "S", "M", "L", "XL"],
      colors: [{ name: "Mustard & Ivory", hex: "#B8811E" }],
      images: [
        "IMAGES/collection/mustard-ivory-salwar.jpg",
        "IMAGES/collection/mustard-ivory-salwar-detail.jpg"
      ],
      description:
        "A mustard raw silk kurta with a hand-embroidered zari yoke and embroidered bell sleeves, paired with an ivory salwar with buti work and a sheer mustard dupatta.",
      care: "Dry clean only.",
      sku: "TEE-SS-105",
      stock: 12
    },
    {
      id: "tee-beige-peplum-flared",
      name: "Beige Peplum Kurta with Flared Skirt & Dupatta",
      category: "Festive Suits & Dupattas",
      categorySlug: "festive-suits",
      price: 8999,
      originalPrice: 10499,
      discountPercent: 14,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.9,
      reviewsCount: 8,
      fabric: "Chanderi Silk",
      craft: "Shimmer Weave with Scalloped Gota Dupatta",
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      colors: [{ name: "Soft Beige", hex: "#E3C9A8" }],
      images: [
        "IMAGES/collection/beige-peplum-flared.jpg",
        "IMAGES/collection/beige-peplum-flared-detail.jpg"
      ],
      description:
        "An elegant beige peplum kurta over a floor-length flared skirt, with a matching dupatta finished in a scalloped gota border. Light, graceful and perfect for day functions.",
      care: "Dry clean recommended.",
      sku: "TEE-FS-304",
      stock: 9
    },
    {
      id: "tee-rust-patiala-suit",
      name: "Rust Embroidered Patiala Suit",
      category: "Salwar Suits",
      categorySlug: "salwar-suits",
      price: 5499,
      originalPrice: 6499,
      discountPercent: 15,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.8,
      reviewsCount: 14,
      fabric: "Cotton Silk",
      craft: "Scattered Zari Buti & Sweetheart Neckline",
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      colors: [{ name: "Rust Orange", hex: "#B5532C" }],
      images: [
        "IMAGES/collection/rust-patiala-suit.jpg",
        "IMAGES/collection/rust-patiala-suit-detail.jpg"
      ],
      description:
        "A rust orange kurta with a sweetheart neckline and scattered zari buti, paired with a classic Patiala salwar and a matching dupatta. An easy everyday Punjabi favourite.",
      care: "Dry clean recommended.",
      sku: "TEE-SS-106",
      stock: 15
    },
    {
      id: "tee-lemon-yellow-patiala",
      name: "Lemon Yellow Patiala Suit with Blue Embroidery",
      category: "Salwar Suits",
      categorySlug: "salwar-suits",
      price: 5999,
      originalPrice: 6999,
      discountPercent: 14,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 4.8,
      reviewsCount: 10,
      fabric: "Soft Cotton Silk",
      craft: "Blue Thread Embroidery on Sleeves & Hems",
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      colors: [{ name: "Lemon Yellow", hex: "#EEE37A" }],
      images: [
        "IMAGES/collection/lemon-yellow-patiala.jpg",
        "IMAGES/collection/lemon-yellow-patiala-detail.jpg"
      ],
      description:
        "A fresh lemon yellow kurta with powder blue floral embroidery on the sleeves, a Patiala salwar with embroidered hems and a sheer yellow dupatta. Made for mehndi and summer celebrations.",
      care: "Dry clean recommended.",
      sku: "TEE-SS-107",
      stock: 12
    },
    {
      id: "tee-powder-blue-peplum",
      name: "Powder Blue Peplum Suit with Embroidered Skirt",
      category: "Festive Suits & Dupattas",
      categorySlug: "festive-suits",
      price: 9999,
      originalPrice: 11499,
      discountPercent: 13,
      badge: "New Arrival",
      isNewArrival: true,
      isBestSeller: false,
      featured: true,
      rating: 5.0,
      reviewsCount: 6,
      fabric: "Raw Silk & Net",
      craft: "Zardozi, Stone & Pearl Work",
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      colors: [{ name: "Powder Blue", hex: "#8FA7B8" }],
      images: [
        "IMAGES/collection/powder-blue-peplum.jpg",
        "IMAGES/collection/powder-blue-peplum-detail.jpg"
      ],
      description:
        "A powder blue raw silk peplum with a jewelled zardozi bodice and pearl-trimmed hem, paired with a flared embroidered skirt and a net dupatta with a heavy gold border.",
      care: "Dry clean recommended.",
      sku: "TEE-FS-305",
      stock: 7
    }
  ];

  // When the site runs through server.js, /api/catalog.js has already loaded
  // the live catalog (prices, stock) from the Neon database.
  const LIVE = window.EthnicEditCatalog;
  const CATEGORIES = LIVE ? LIVE.categories : SEED_CATEGORIES;
  const PRODUCTS = LIVE ? LIVE.products : SEED_PRODUCTS;

  const TESTIMONIALS = [
    {
      quote:
        "The ruby red zardozi suit looked even richer in person. The embroidery is so neat, and the fit was perfect right out of the box.",
      author: "Simran Kaur",
      location: "Ludhiana • Purchased Ruby Red Zardozi Suit"
    },
    {
      quote:
        "I wore the champagne Anarkali to my cousin's wedding and everyone asked where it was from. The flare and the border work are stunning.",
      author: "Harpreet Sandhu",
      location: "Chandigarh • Purchased Champagne Anarkali"
    },
    {
      quote:
        "Beautiful packing, quick delivery and the sea-green dupatta is a showstopper. Proper Punjabi elegance without feeling overdone.",
      author: "Navneet Gill",
      location: "Amritsar • Purchased Crimson Suit with Organza Dupatta"
    }
  ];

  function formatINR(amount) {
    return "₹" + Number(amount || 0).toLocaleString("en-IN");
  }

  function findProduct(id) {
    return PRODUCTS.find((p) => p.id === id) || null;
  }

  function getProductById(id) {
    return findProduct(id) || PRODUCTS[0];
  }

  function getRelatedProducts(product, limit = 4) {
    const sameCategory = PRODUCTS.filter(
      (p) => p.categorySlug === product.categorySlug && p.id !== product.id
    );
    const others = PRODUCTS.filter(
      (p) => p.categorySlug !== product.categorySlug && p.id !== product.id
    );
    return [...sameCategory, ...others].slice(0, limit);
  }

  return {
    CATEGORIES,
    PRODUCTS,
    TESTIMONIALS,
    formatINR,
    findProduct,
    getProductById,
    getRelatedProducts
  };
})();
