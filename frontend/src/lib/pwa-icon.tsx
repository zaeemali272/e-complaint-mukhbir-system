import { ImageResponse } from "next/og";

/**
 * Renders the portal shield emblem as a PNG app icon.
 * Generated at request time so no binary assets live in the repo.
 * `maskable` uses a full-bleed background with the shield inside the
 * safe zone; the standard variant sits on a navy rounded panel.
 */
export function pwaIconResponse(size: number, maskable = false) {
  const shield = Math.round(size * (maskable ? 0.54 : 0.64));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: maskable ? "#01411c" : "#0b2a4a",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: maskable ? "100%" : "88%",
            height: maskable ? "100%" : "88%",
            borderRadius: maskable ? 0 : Math.round(size * 0.16),
            backgroundColor: "#01411c",
          }}
        >
          <svg
            width={shield}
            height={Math.round(shield * 1.12)}
            viewBox="0 0 48 54"
          >
            <path
              d="M24 2l17 6v15c0 12-7.2 21.6-17 27C14.2 44.6 7 35 7 23V8z"
              fill="#ffffff"
            />
            <path
              d="M24 6.4l13.2 4.6V23c0 9.4-5.6 17-13.2 21.4C16.4 40 10.8 32.4 10.8 23V11z"
              fill="#0b2a4a"
            />
            <path
              d="M16.5 27l5.2 5.2L32 20.4"
              fill="none"
              stroke="#ffffff"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
