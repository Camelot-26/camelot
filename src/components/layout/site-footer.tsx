import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-brand">
        <Link className="brand brand-footer" href="/">
          CAMELOT<span>.</span>
        </Link>
        <p>A welcoming place to stay, gather, and eat well.</p>
      </div>
      <nav aria-label="Explore Camelot" className="site-footer-column">
        <h2>Explore</h2>
        <ul>
          <li>
            <Link href="/#experience">Experience</Link>
          </li>
          <li>
            <Link href="/#performance">What&apos;s On</Link>
          </li>
          <li>
            <Link href="/#menu">Food &amp; Drinks</Link>
          </li>
          <li>
            <Link href="/#spaces">Venue</Link>
          </li>
        </ul>
      </nav>
      <nav aria-label="Get in touch" className="site-footer-column">
        <h2>Get in Touch</h2>
        <ul>
          <li>
            <Link href="/contact">Contact Us</Link>
          </li>
          <li>
            <Link href="/general-enquiry">General Enquiry</Link>
          </li>
          <li>
            <Link href="/private-events">Private Events</Link>
          </li>
          <li>
            <Link href="/customer/bookings/new">Book a Table</Link>
          </li>
        </ul>
      </nav>
      <div className="site-footer-meta">
        <small>© Camelot Dining Entertainment</small>
        <Link href="/login">Account</Link>
      </div>
    </footer>
  );
}
