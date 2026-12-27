import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Product photos are resized and cached here, not hotlinked by the browser.
  images: {
    remotePatterns: [
      new URL("https://images.openfoodfacts.org/images/products/**"),
      new URL("https://images.openbeautyfacts.org/images/products/**"),
      new URL("https://upload.wikimedia.org/wikipedia/commons/**"),
    ],
    minimumCacheTTL: 2_678_400,
  },
  // The account panel used to live at /?panel=akun.
  redirects: async () => [
    {
      source: "/",
      has: [{ type: "query", key: "panel", value: "akun" }],
      destination: "/akun",
      permanent: false,
    },
  ],
};

export default nextConfig;
