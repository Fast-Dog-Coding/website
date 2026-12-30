import { ImageResponse } from "next/og";
import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  OgFrame,
} from "@/_components/og/OgFrame";
import { HOME_HERO, HOME_HERO_HEADING_TEXT } from "@/lib/site-copy";

export const alt = `Fast Dog Coding — ${HOME_HERO_HEADING_TEXT}`;
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <OgFrame>
        {/* Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            maxWidth: 760,
          }}
        >
          <div
            style={{
              fontSize: 42,
              fontWeight: 700,
              lineHeight: 1.2,
              letterSpacing: "-0.02em",
            }}
          >
            {HOME_HERO.heading}
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 600,
              color: "#A3A3A3",
              lineHeight: 1.3,
            }}
          >
            {HOME_HERO.subheading}
          </div>
        </div>
      </OgFrame>
    ),
    { ...size },
  );
}
