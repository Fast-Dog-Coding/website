/**
 * SiteFooter
 *
 * Footer with lightweight CTA links and legal nav.
 * Queries the canonical CTA section by slug for consistent data.
 * Source: TDS § 3 wireframe (lines 557–574)
 */

import Link from "next/link";
import { enrichCtaSectionData } from "@/lib/cta-channels";
import { visiblePageWhere } from "@/lib/page-visibility";
import { prisma } from "@/lib/prisma";
import type { CtaSectionData } from "@/types";

const FIELD_NOTES_FALLBACK_LABEL = "Field Notes";

export async function SiteFooter() {
  const currentYear = new Date().getFullYear();

  const [ctaSection, writingPage] = await Promise.all([
    prisma.section.findFirst({
      where: { slug: "cta-default" },
      select: { data: true },
    }),
    prisma.page.findFirst({
      where: { slug: "writing", ...visiblePageWhere() },
      select: { slug: true, navLabel: true },
    }),
  ]);

  const ctaData = enrichCtaSectionData(
    (ctaSection?.data as Record<string, unknown>) ?? {},
  ) as unknown as CtaSectionData;
  const channels = ctaData.channels ?? [];

  const fieldNotesLabel =
    writingPage?.navLabel?.trim() || FIELD_NOTES_FALLBACK_LABEL;

  return (
    <footer className="w-full border-t border-border bg-surface">
      <div className="container mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 py-8 sm:flex-row">
        {/* Lightweight CTA */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <a
            href="/files/resume.pdf"
            target="_blank"
            className="text-sm text-secondary transition-colors duration-150 hover:text-accent"
          >
            Resume
          </a>
          {channels.map((channel) => (
            <a
              key={channel.short_label || channel.label}
              href={channel.href}
              target={channel.target}
              rel={channel.rel}
              className="text-sm text-secondary transition-colors duration-150 hover:text-accent"
            >
              {channel.short_label || channel.label}
            </a>
          ))}
        </div>

        {/* Legal */}
        <div className="flex flex-col items-center gap-y-2 text-sm text-secondary sm:flex-row sm:items-center sm:gap-4">
          <span>
            &copy; {currentYear}{" "}
            <span className="text-primary">Fast Dog Coding, LLC.</span>
          </span>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 sm:contents">
            {writingPage ? (
              <Link
                href="/writing"
                className="transition-colors duration-150 hover:text-accent"
              >
                {fieldNotesLabel}
              </Link>
            ) : null}
            <Link
              href="/testimonials"
              className="transition-colors duration-150 hover:text-accent"
            >
              Testimonials
            </Link>
            <Link
              href="/legal"
              className="transition-colors duration-150 hover:text-accent"
            >
              Legal
            </Link>
            <Link
              href="/privacy"
              className="transition-colors duration-150 hover:text-accent"
            >
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
