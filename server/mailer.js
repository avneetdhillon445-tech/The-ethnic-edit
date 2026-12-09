// Sends emails through Gmail, using the settings in .env:
//   GMAIL_USER=yourshop@gmail.com
//   GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx   (a Google "App password", not your normal one)
// If they aren't set, emails are printed in the server terminal instead,
// so you can still click the links while testing.

import "./env.js";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import { SITE_URL } from "./env.js";

const user = (process.env.GMAIL_USER || "").trim();
const pass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");

export const mailEnabled = Boolean(user && pass);

const transporter = mailEnabled
  ? nodemailer.createTransport({ service: "gmail", auth: { user, pass } })
  : null;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// The logo travels inside each email (as an attachment the email points to),
// so it shows even though the site is on localhost.
const LOGO_CID = "logo@theethnicedit";
const LOGO_FILE = fileURLToPath(new URL("../public/IMAGES/email/logo.jpg", import.meta.url));

// Brand colours (from CSS/style.css and the logo).
const C = {
  cream: "#FCF1E1", ivory: "#FFFAF5", burgundy: "#722F37", gold: "#B08D57",
  goldLight: "#E8C9A8", text: "#3D2525", muted: "#6E4F4F"
};
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const SHOP_EMAIL = "avneetdhillon445@gmail.com";
const SHOP_PHONE = "+91 99964 57636";
const SHOP_TEL = "+919996457636";
const INSTAGRAM = "https://instagram.com/the.ethnic.ediit";

// Email programs only reliably understand old-fashioned table layouts with
// inline styles, so that's what this is.
function layout({ preheader, eyebrow, heading, paragraphs, detailsHtml = "", detailsText = "", buttonText, link, note, linkFallback = true }) {
  const p = (t) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.7;color:${C.text};">${esc(t)}</p>`;
  const year = new Date().getFullYear();

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${C.cream};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.cream};">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.cream};">
    <tr><td align="center" style="padding:28px 12px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">

        <!-- Logo -->
        <tr><td align="center" style="padding:0 0 8px;">
          <a href="${esc(SITE_URL)}" style="text-decoration:none;">
            <img src="cid:${LOGO_CID}" width="200" height="200" alt="The Ethnic Edit Boutique"
                 style="display:block;width:200px;height:200px;border:0;outline:none;">
          </a>
        </td></tr>

        <!-- Card -->
        <tr><td style="background:#FFFFFF;border:1px solid ${C.goldLight};border-top:4px solid ${C.burgundy};border-radius:6px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr><td style="padding:40px 44px 12px;" class="pad">
              <p style="margin:0 0 10px;font-family:${SANS};font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${C.gold};font-weight:bold;">${esc(eyebrow)}</p>
              <h1 style="margin:0 0 20px;font-family:${SERIF};font-size:30px;line-height:1.2;font-weight:600;color:${C.burgundy};">${esc(heading)}</h1>
              ${paragraphs.map(p).join("")}
            </td></tr>
            ${detailsHtml ? `<tr><td style="padding:4px 44px 12px;">${detailsHtml}</td></tr>` : ""}

            <!-- Button -->
            <tr><td align="center" style="padding:12px 44px 28px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td align="center" bgcolor="${C.burgundy}" style="border-radius:4px;">
                  <a href="${esc(link)}" target="_blank"
                     style="display:inline-block;padding:15px 38px;font-family:${SANS};font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${C.ivory};text-decoration:none;border-radius:4px;">${esc(buttonText)}</a>
                </td>
              </tr></table>
            </td></tr>

            <!-- Divider + note -->
            <tr><td style="padding:0 44px;">
              <div style="height:1px;line-height:1px;background:${C.goldLight};">&nbsp;</div>
            </td></tr>
            <tr><td style="padding:22px 44px 10px;">
              <p style="margin:0 0 14px;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted};">${esc(note)}</p>
              ${linkFallback ? `<p style="margin:0 0 28px;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted};">
                If the button doesn't work, copy this address into your browser:<br>
                <a href="${esc(link)}" style="color:${C.burgundy};word-break:break-all;">${esc(link)}</a>
              </p>` : ""}
              <p style="margin:0 0 32px;font-family:${SERIF};font-size:18px;font-style:italic;color:${C.text};">
                With warmth,<br><span style="font-style:normal;font-weight:600;color:${C.burgundy};">The Ethnic Edit Atelier</span>
              </p>
            </td></tr>
          </table>
        </td></tr>

        <!-- Footer -->
        <tr><td align="center" style="padding:28px 20px 0;">
          <p style="margin:0 0 6px;font-family:${SERIF};font-size:16px;letter-spacing:4px;color:${C.burgundy};font-weight:600;">THE ETHNIC EDIT</p>
          <p style="margin:0 0 16px;font-family:${SANS};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.gold};">Timeless Indian Elegance</p>
          <p style="margin:0 0 16px;font-family:${SANS};font-size:12px;">
            <a href="${esc(SITE_URL)}/shop.html" style="color:${C.burgundy};text-decoration:none;">Shop</a>
            <span style="color:${C.goldLight};">&nbsp;&bull;&nbsp;</span>
            <a href="${esc(SITE_URL)}/collections.html" style="color:${C.burgundy};text-decoration:none;">Collections</a>
            <span style="color:${C.goldLight};">&nbsp;&bull;&nbsp;</span>
            <a href="${esc(SITE_URL)}/contact.html" style="color:${C.burgundy};text-decoration:none;">Contact</a>
            <span style="color:${C.goldLight};">&nbsp;&bull;&nbsp;</span>
            <a href="${INSTAGRAM}" style="color:${C.burgundy};text-decoration:none;">Instagram</a>
          </p>
          <p style="margin:0 0 6px;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.muted};">
            Questions? Write to us at <a href="mailto:${SHOP_EMAIL}" style="color:${C.muted};">${SHOP_EMAIL}</a>
            or call <a href="tel:${SHOP_TEL}" style="color:${C.muted};">${SHOP_PHONE}</a>
          </p>
          <p style="margin:0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.muted};">
            You're receiving this because of activity on your The Ethnic Edit account.<br>&copy; ${year} The Ethnic Edit. All rights reserved.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    "THE ETHNIC EDIT - Timeless Indian Elegance", "",
    heading, "", ...paragraphs.flatMap((t) => [t, ""]),
    ...(detailsText ? [detailsText, ""] : []),
    `${buttonText}: ${link}`, "", note, "",
    "With warmth,", "The Ethnic Edit Atelier", "",
    `Questions? ${SHOP_EMAIL} or call ${SHOP_PHONE}`
  ].join("\n");

  return { html, text };
}

async function send(to, subject, body) {
  if (!transporter) {
    console.log(`\n[Email not sent: Gmail not set up in .env]\nTo: ${to}\nSubject: ${subject}\n${body.text}\n`);
    return;
  }
  await transporter.sendMail({
    from: `"The Ethnic Edit" <${user}>`,
    to,
    subject,
    ...body,
    attachments: [{ filename: "the-ethnic-edit-logo.jpg", path: LOGO_FILE, cid: LOGO_CID }]
  });
}

export function sendVerificationEmail(to, name, token) {
  const link = `${SITE_URL}/api/verify-email?token=${encodeURIComponent(token)}`;
  const first = name.split(" ")[0];
  return send(to, "Please verify your email address | The Ethnic Edit", layout({
    preheader: "One click to finish setting up your boutique account.",
    eyebrow: "Welcome to the Boutique",
    heading: `Namaste, ${first}`,
    paragraphs: [
      "Thank you for creating an account with The Ethnic Edit, your home for handcrafted sarees, designer suits, lehengas and heirloom accessories.",
      "Please confirm your email address to activate your account. Once verified, you can track orders, save pieces to your wishlist and keep your shopping bag on every device."
    ],
    buttonText: "Verify Email Address",
    link,
    note: "This link expires in 24 hours and can be used once. If you didn't create an account with us, you can safely ignore this email."
  }));
}

export function sendPasswordResetEmail(to, name, token) {
  const link = `${SITE_URL}/reset-password.html?token=${encodeURIComponent(token)}`;
  const first = name.split(" ")[0];
  return send(to, "Reset your password | The Ethnic Edit", layout({
    preheader: "Use this link within the next hour to choose a new password.",
    eyebrow: "Account Security",
    heading: `Hello ${first},`,
    paragraphs: [
      "We received a request to reset the password for your The Ethnic Edit account.",
      "Click the button below to choose a new password. For your security, you'll be signed out of any other devices."
    ],
    buttonText: "Reset Password",
    link,
    note: "This link expires in 1 hour and can be used once. If you didn't request a password reset, no action is needed: your password will stay the same."
  }));
}

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

// order = the same object the My Orders page uses (see formatOrder in routes.js).
// The order summary block shared by all order emails.
function orderDetails(order) {
  const a = order.address;
  const cell = `font-family:${SANS};font-size:14px;line-height:1.5;color:${C.text};`;
  const small = `font-family:${SANS};font-size:12px;color:${C.muted};`;
  const label = `font-family:${SANS};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${C.gold};font-weight:bold;`;

  const itemRows = order.items.map((it) => `
    <tr>
      <td style="padding:14px 0;border-bottom:1px solid ${C.goldLight};${cell}">
        <strong style="color:${C.text};">${esc(it.name)}</strong><br>
        <span style="${small}">Size ${esc(it.size)} &middot; ${esc(it.color)} &middot; Qty ${it.qty}</span>
      </td>
      <td align="right" style="padding:14px 0 14px 12px;border-bottom:1px solid ${C.goldLight};white-space:nowrap;${cell}">${inr(it.lineTotal)}</td>
    </tr>`).join("");

  const totalRow = (name, value, strong) => `
    <tr>
      <td style="padding:6px 0;${cell}${strong ? `font-weight:bold;font-size:16px;color:${C.burgundy};` : ""}">${name}</td>
      <td align="right" style="padding:6px 0;white-space:nowrap;${cell}${strong ? `font-weight:bold;font-size:16px;color:${C.burgundy};` : ""}">${value}</td>
    </tr>`;

  const detailsHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="background:${C.ivory};border:1px solid ${C.goldLight};border-radius:6px;margin:0 0 24px;">
      <tr>
        <td style="padding:16px 18px;" valign="top">
          <div style="${label}">Order Number</div>
          <div style="${cell}font-weight:bold;">${esc(order.orderId)}</div>
        </td>
        <td style="padding:16px 18px;" valign="top">
          <div style="${label}">Order Date</div>
          <div style="${cell}">${esc(order.dateLabel)}</div>
        </td>
        <td style="padding:16px 18px;" valign="top">
          <div style="${label}">Payment</div>
          <div style="${cell}">${esc(order.paymentMethod)}</div>
        </td>
      </tr>
    </table>

    <div style="${label}margin-bottom:4px;">Your Pieces</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${itemRows}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0 24px;">
      ${totalRow("Subtotal", inr(order.subtotal))}
      ${totalRow("Delivery", order.deliveryFee === 0 ? "Complimentary" : inr(order.deliveryFee))}
      <tr><td colspan="2" style="padding:4px 0;"><div style="height:1px;line-height:1px;background:${C.goldLight};">&nbsp;</div></td></tr>
      ${totalRow("Total", inr(order.grandTotal), true)}
    </table>

    <div style="${label}margin-bottom:6px;">Delivering To</div>
    <p style="margin:0 0 8px;${cell}">
      ${esc(order.customer.fullName)}<br>
      ${esc(a.street)}<br>
      ${esc(a.city)}, ${esc(a.state)} &ndash; ${esc(a.pincode)}<br>
      <span style="${small}">Phone: ${esc(order.customer.phone)}</span>
    </p>`;

  const detailsText = [
    `Order number: ${order.orderId}`,
    `Order date: ${order.dateLabel}`,
    `Payment: ${order.paymentMethod}`, "",
    ...order.items.map((it) => `- ${it.name} (Size ${it.size}, ${it.color}) x ${it.qty}: ${inr(it.lineTotal)}`), "",
    `Subtotal: ${inr(order.subtotal)}`,
    `Delivery: ${order.deliveryFee === 0 ? "Complimentary" : inr(order.deliveryFee)}`,
    `Total: ${inr(order.grandTotal)}`, "",
    "Delivering to:", order.customer.fullName, a.street, `${a.city}, ${a.state} - ${a.pincode}`
  ].join("\n");

  return { detailsHtml, detailsText };
}

export function sendOrderConfirmationEmail(order) {
  const first = order.customer.fullName.split(" ")[0];
  const { detailsHtml, detailsText } = orderDetails(order);
  return send(order.customer.email, `Order confirmed: ${order.orderId} | The Ethnic Edit`, layout({
    preheader: `Thank you for your order ${order.orderId}. Total ${inr(order.grandTotal)}.`,
    eyebrow: "Order Confirmed",
    heading: `Thank you, ${first}`,
    paragraphs: [
      "We're delighted to confirm your order. Our atelier is now preparing your pieces with care, and we'll write again as soon as they're on their way."
    ],
    detailsHtml,
    detailsText,
    buttonText: "View My Orders",
    link: `${SITE_URL}/my-orders.html`,
    linkFallback: false,
    note: "Have a question about your order, sizing or delivery? Simply reply to this email and our team will be happy to help."
  }));
}

// Sent when the admin marks an order Shipped or Delivered.
export function sendOrderStatusEmail(order) {
  const first = order.customer.fullName.split(" ")[0];
  const { detailsHtml, detailsText } = orderDetails(order);
  const label = `font-family:${SANS};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${C.gold};font-weight:bold;`;

  if (order.status === "Shipped") {
    const trackingHtml = order.tracking
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="background:${C.burgundy};border-radius:6px;margin:0 0 24px;">
           <tr><td style="padding:18px 20px;">
             <div style="${label}color:${C.goldLight};">Courier &amp; Tracking</div>
             <div style="font-family:${SANS};font-size:17px;font-weight:bold;color:${C.ivory};margin-top:4px;">${esc(order.tracking)}</div>
           </td></tr>
         </table>`
      : "";
    return send(order.customer.email, `Your order ${order.orderId} is on its way | The Ethnic Edit`, layout({
      preheader: order.tracking ? `Shipped with ${order.tracking}.` : `Good news: order ${order.orderId} has shipped.`,
      eyebrow: "On Its Way",
      heading: `Good news, ${first}!`,
      paragraphs: [
        "Your pieces have been carefully wrapped in muslin and have left our atelier. They're now on their way to you.",
        order.tracking
          ? "You can follow your parcel on the courier's website using the tracking details below."
          : "Delivery usually takes 3 to 7 working days, depending on your location."
      ],
      detailsHtml: trackingHtml + detailsHtml,
      detailsText: (order.tracking ? `Courier & tracking: ${order.tracking}\n\n` : "") + detailsText,
      buttonText: "View My Orders",
      link: `${SITE_URL}/my-orders.html`,
      linkFallback: false,
      note: "Please keep your phone handy: the courier may call before delivery. Questions? Simply reply to this email."
    }));
  }

  if (order.status === "Delivered") {
    return send(order.customer.email, `Your order ${order.orderId} has been delivered | The Ethnic Edit`, layout({
      preheader: "Your pieces have arrived. We hope you love them.",
      eyebrow: "Delivered",
      heading: `It's arrived, ${first}`,
      paragraphs: [
        "Your order has been delivered. We hope your new pieces bring you joy for many celebrations to come.",
        "For lasting beauty, follow the care note on each label. Most silks and zari work are best dry cleaned and stored wrapped in soft muslin."
      ],
      detailsHtml,
      detailsText,
      buttonText: "Discover New Arrivals",
      link: `${SITE_URL}/shop.html`,
      linkFallback: false,
      note: "Something not quite right? Reply to this email within 7 days of delivery and our team will make it right."
    }));
  }

  return Promise.resolve();
}

// Checks the Gmail login without sending anything.
export async function verifyMailSetup() {
  if (!transporter) return false;
  await transporter.verify();
  return true;
}
