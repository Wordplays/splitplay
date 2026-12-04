import type { Metadata } from "next";
import "../globals.css";

/**
 * SplitPay Web — split-bill demo UI (Next.js), styled after
 * docs/splitpay-ui-export.html ("Minimal Ink" design system).
 */
export const metadata: Metadata = {
  title: "SplitPay — Split payments on-chain",
  description:
    "One payment. Split on-chain. Collect group shares in tUSD8 on QDay Aevum Testnet.",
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
