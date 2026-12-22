import { ImageResponse } from "next/og";
import { story } from "@/lib/queries";

const size = { width: 1200, height: 630 };

// Share image used when a story has no cover photo: /og/<story-slug>
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await story(slug);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
        background: "#0b1530", color: "#f4f6fb", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#f2773a", letterSpacing: 4, textTransform: "uppercase" }}>
          {a?.section?.name ?? "The Desk"}
        </div>
        <div style={{ fontSize: a && a.title.length > 80 ? 56 : 68, fontWeight: 700, lineHeight: 1.1, display: "flex" }}>
          {a?.title ?? "The Desk"}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#aab3c8" }}>
          <span>The Desk · by Ray Creatives</span>
          <span>desk.raycreatives.co.ke</span>
        </div>
      </div>
    ),
    size,
  );
}
