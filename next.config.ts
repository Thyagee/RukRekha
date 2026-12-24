import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Loaded at run time: WebAssembly and native code do not survive bundling.
  serverExternalPackages: ["@meshsdk/core", "@meshsdk/core-cst", "@meshsdk/transaction", "firebase-admin", "sharp"],
  outputFileTracingExcludes: { "/*": ["apps/**", "backend/**", "cardano-mint/**", ".data/**"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=()" },
        ],
      },
    ];
  },
};

export default config;
