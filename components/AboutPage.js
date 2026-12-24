import BrandLogo from "./BrandLogo";
import WhatsAppFab from "./WhatsAppFab";
import WhatsAppIcon from "./WhatsAppIcon";
import { AccountIcon } from "./MediaIcons";
import { naira } from "../lib/format";
import { whatsappLink } from "../lib/whatsapp";
import BackButton from "./BackButton";

function fillAmounts(text, site) {
  return String(text || "")
    .replace(/\{deliveryFee\}/g, naira(site.deliveryFee))
    .replace(/\{freeDeliveryFrom\}/g, naira(site.freeDeliveryFrom))
    .replace(/\{commitmentFee\}/g, naira(site.commitmentFee));
}

export default function AboutPage({ site }) {
  const about = site.about || {};
  const waLink = whatsappLink(site, "Hello VNESS, I have a question.");
  const deliveryText = fillAmounts(about.delivery, site);
  const returnsText = fillAmounts(about.returns, site);
  const freeFrom = site.freeDeliveryEnabled !== false ? naira(site.freeDeliveryFrom) : "";

  return (
    <>
      <header className="about-head"><BackButton fallback="/" label="Back to store" />
        <a className="logo" href="/"><BrandLogo variant="emblem" className="logo-emblem" alt="" /><span>VNESS</span></a>
        <div className="about-head-links">
          <nav aria-label="Pages">
            <a href="/">Shop</a>
            <a href="/about" aria-current="page">About us</a>
          </nav>
          <a className="account-link" href="/account"><AccountIcon /> Account</a>
        </div>
      </header>

      <main className="about-page">
        <section className="about-hero">
          <p className="about-kicker">VNESS</p>
          <h1>{about.heading || "About VNESS"}</h1>
          {about.story && <p className="about-lead">{about.story}</p>}
        </section>

        <section className="about-facts" aria-label="Order and delivery at a glance">
          <div><span>Delivery fee</span><strong>{naira(site.deliveryFee)}</strong></div>
          {freeFrom && <div><span>Free delivery from</span><strong>{freeFrom}</strong></div>}
          <div><span>Pay-on-delivery commitment</span><strong>{naira(site.commitmentFee)}</strong></div>
          <div><span>Delivery area</span><strong>All of Nigeria</strong></div>
        </section>

        <div className="about-grid">
          {deliveryText && (
            <section className="about-card" aria-labelledby="about-delivery">
              <h2 id="about-delivery">Delivery</h2>
              <p>{deliveryText}</p>
            </section>
          )}
          {returnsText && (
            <section className="about-card" aria-labelledby="about-returns">
              <h2 id="about-returns">Returns &amp; exchanges</h2>
              <p>{returnsText}</p>
            </section>
          )}
        </div>

        <section className="about-cta" aria-label="Next steps">
          <p>Ready to find something you love?</p>
          <div className="about-cta-actions">
            <a className="btn" href="/#shop">Shop the collection</a>
            {waLink && (
              <a className="btn-outline" href={waLink} target="_blank" rel="noreferrer">
                <WhatsAppIcon /> Chat on WhatsApp
              </a>
            )}
          </div>
        </section>
      </main>

      <footer>
        <BrandLogo variant="full" className="footer-logo" alt="VNESS crest" />
        <p>© 2026 VNESS. Delivery across Nigeria. Pay by card, bank transfer or USSD with Paystack.</p>
        <p className="footer-about"><a href="/">Back to the store</a></p>
      </footer>
      {waLink && <WhatsAppFab href={waLink} />}
    </>
  );
}
