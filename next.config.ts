import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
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
