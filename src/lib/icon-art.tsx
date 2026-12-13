// Shared artwork for the app icons (rendered to PNG by next/og's ImageResponse).
// `pad` shrinks the mark so it survives "maskable" cropping on Android.
export function IconArt({ px, pad = 0 }: { px: number; pad?: number }) {
  const inner = px * (1 - pad * 2);
  return (
    <div style={{ width: px, height: px, display: "flex", alignItems: "center", justifyContent: "center", background: "#fbf8f3" }}>
      <div style={{
        width: inner, height: inner, borderRadius: pad ? inner / 2 : inner * 0.22, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", background: "#e4ebdf", color: "#2e2b33",
      }}>
        <div style={{ fontSize: inner * 0.42, fontWeight: 700, letterSpacing: -inner * 0.02, lineHeight: 1 }}>27</div>
        {inner >= 96 && <div style={{ marginTop: inner * 0.04, width: inner * 0.34, height: Math.max(2, inner * 0.035), borderRadius: 99, background: "#c98a9b" }} />}
      </div>
    </div>
  );
}
