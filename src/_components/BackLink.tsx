/**
 * Link back to a parent list page (Field Notes, Gallery, and future lists).
 * Renders inside a breadcrumb nav; the arrow is decorative.
 */

import Link from "next/link";

const LINK_CLASS =
  "text-sm text-secondary transition-colors duration-150 hover:text-accent";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <Link href={href} className={LINK_CLASS}>
        <span aria-hidden="true">← </span>
        {label}
      </Link>
    </nav>
  );
}
