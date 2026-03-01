import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import WalletBar from "@/components/WalletBar";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Coin Flip — Bitcoin Taproot",
  description: "Trustless coin flip game for two players",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <WalletBar />
        {children}
      </body>
    </html>
  );
}
