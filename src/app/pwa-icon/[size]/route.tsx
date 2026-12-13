import { ImageResponse } from "next/og";
import { IconArt } from "@/lib/icon-art";

// Install icons for the web app manifest: /pwa-icon/192, /pwa-icon/512, /pwa-icon/maskable
const SIZES: Record<string, { px: number; pad: number }> = {
  "192": { px: 192, pad: 0 },
  "512": { px: 512, pad: 0 },
  maskable: { px: 512, pad: 0.12 },
};

export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  const s = SIZES[size];
  if (!s) return new Response("Not found", { status: 404 });
  return new ImageResponse(<IconArt px={s.px} pad={s.pad} />, { width: s.px, height: s.px });
}
