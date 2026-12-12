import Link from "next/link";

const navigation = [
  { href: "/#experience", label: "Experience" },
  { href: "/whats-on", label: "What's On" },
  { href: "/rewards", label: "Rewards" },
  { href: "/#menu", label: "Food & Drinks" },
  { href: "/#spaces", label: "Venue" },
  { href: "/private-events", label: "Private Events" },
  { href: "/contact", label: "Contact Us" },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Camelot home">
        CAMELOT<span>.</span>
      </Link>
      <nav aria-label="Main navigation" className="site-nav">
        {navigation.map((item) => (
          <Link href={item.href} key={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="site-header-actions">
        <Link className="header-account" href="/login">
          Account
        </Link>
        <Link className="header-booking" href="/#founding">
          Join the List
        </Link>
        <details className="site-menu">
          <summary aria-label="Toggle main navigation menu">
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </summary>
          <nav aria-label="Mobile main navigation" className="site-menu-panel">
            {navigation.map((item) => (
              <Link href={item.href} key={item.href}>
                {item.label}
              </Link>
            ))}
            <Link href="/general-enquiry">General Enquiry</Link>
            <Link href="/login">Account</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
