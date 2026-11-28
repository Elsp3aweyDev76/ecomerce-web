import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { Inter } from "next/font/google";
import { cn } from "@/lib/utils";
import Header from "@/components/header/navbar/page";
import Footer from "@/components/footer/footer";
import ScrollNavbar from "@/components/header/navbar/scroll-navbar";
import { CheckoutScopeSyncer } from "@/components/checkout/product-pay-button";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "My Shopping | E-Commerce & Paymob Checkout",
  description: "Shop products and pay securely with Paymob.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en" className={cn("font-sans", inter.variable)}>
        <body className="font-poppins antialiased">
          <CheckoutScopeSyncer />
          <ScrollNavbar
            threshold={80}
            scrolledClassName="bg-white/95 backdrop-blur-md border-b border-gray-200"
          >
            <Header />
          </ScrollNavbar>

          {children}
          <Footer />
        </body>
      </html>
    </ClerkProvider>
  );
}
