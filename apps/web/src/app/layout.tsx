import type { Metadata } from "next";
import "../globals.css";
import { WalletProvider } from "@/lib/wallet";
import { TopNav, Footer } from "@/components/nav";

/**
 * SplitPay Web — split-bill demo UI (Next.js), styled after
 * docs/splitpay-ui-export.html ("Minimal Ink" design system).
 *
 * WalletProvider lives here so wallet state (address, balances) survives
 * client-side navigation — no "connect wallet" prompt on every page.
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@100..800&family=Mona+Sans:wght@200..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <WalletProvider>
          <div className="flex min-h-screen flex-col">
            <TopNav />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </WalletProvider>
      </body>
    </html>
  );
}
