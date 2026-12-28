import { ImageResponse } from "next/og";
import {
  ACTIVE_SOCIAL_CARD,
  SOCIAL_CARD_ALT,
  SOCIAL_CARD_SIZE,
  renderSocialCard,
} from "@/lib/social-card";

export const alt = SOCIAL_CARD_ALT;
export const size = SOCIAL_CARD_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(renderSocialCard(ACTIVE_SOCIAL_CARD), {
    ...size,
  });
}
