import type { Metadata } from "next";

/**
 * SplitPay Web — split-bill demo UI (Next.js).
 * Full spec: docs/DESIGN.md — Phase 4 implementation.
 * Routes planned: / /split/new /split/[id] /splits /api-playground /settings/safety
 */
export const metadata: Metadata = {
  title: "SplitPay — Split payments on-chain",
  description:
    "One payment. Split on-chain in seconds. Powered by tUSD8 on QDay Aevum Testnet.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
