import Link from "next/link";

export function PageBackLink({
  href,
  children,
}: {
  href: string;
  children: string;
}) {
  return (
    <Link className="page-back-link" href={href}>
      <span aria-hidden="true">←</span>
      {children}
    </Link>
  );
}
