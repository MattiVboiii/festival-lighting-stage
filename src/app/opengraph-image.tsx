import { ImageResponse } from "next/og";
import { PRODUCT_DESCRIPTION, PRODUCT_NAME, PRODUCT_STATUS } from "@/product/info";

export const alt = `${PRODUCT_NAME} ${PRODUCT_STATUS}`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0d0f13",
          color: "#f4f4f5",
          padding: 72,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#f59e0b",
              color: "#111111",
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            FLS
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              letterSpacing: 4,
              textTransform: "uppercase",
              color: "#fbbf24",
            }}
          >
            {PRODUCT_STATUS}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 700 }}>{PRODUCT_NAME}</div>
          <div style={{ fontSize: 28, color: "#a1a1aa", maxWidth: 900 }}>
            {PRODUCT_DESCRIPTION}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
