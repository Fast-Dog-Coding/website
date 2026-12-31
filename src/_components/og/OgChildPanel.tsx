/**
 * Child-page copy inside the shared Open Graph frame.
 * Titles wrap on spaces; the chooser steps the font size so a long title
 * stays within three lines.
 */

import type { OgImageContent } from "@/lib/og-image-content";

const TITLE_STYLE = {
  fontWeight: 700,
  lineHeight: 1.2,
  letterSpacing: "-0.02em",
} as const;

export function OgChildPanel({ content }: { content: OgImageContent }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        maxWidth: 760,
      }}
    >
      {content.kind !== "page" && (
        <div
          style={{
            fontSize: 22,
            fontWeight: 600,
            color: "#BE9541",
            letterSpacing: "0.04em",
          }}
        >
          {content.label}
        </div>
      )}

      {content.kind === "article" && content.seriesLine && (
        <div
          style={{
            fontSize: 24,
            fontWeight: 600,
            color: "#A3A3A3",
            lineHeight: 1.3,
          }}
        >
          {content.seriesLine}
        </div>
      )}

      <div
        style={{
          ...TITLE_STYLE,
          fontSize: content.titleFontSize,
        }}
      >
        {content.title}
      </div>

      {content.kind === "article" && (
        <div
          style={{
            fontSize: 28,
            fontWeight: 600,
            color: "#A3A3A3",
            lineHeight: 1.3,
          }}
        >
          {content.date}
        </div>
      )}

      {content.kind === "exhibit" && content.lede && (
        <div
          style={{
            fontSize: 28,
            fontWeight: 600,
            color: "#A3A3A3",
            lineHeight: 1.3,
          }}
        >
          {content.lede}
        </div>
      )}
    </div>
  );
}
