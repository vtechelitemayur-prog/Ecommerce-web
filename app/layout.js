import { Poppins, Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { CartProvider } from "@/contexts/CartContext";
import { AuthProvider } from "@/contexts/AuthContext";
import CheckoutDrawer from "@/components/checkout/CheckoutDrawer";
import WishlistModal from "@/components/cart/WishlistModal";
import ToastContainer from "@/components/feedback/Toast";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata = {
  title: "Mayur Poshak — Modern Menswear & Lifestyle",
  description:
    "Discover thoughtfully crafted clothing and accessories. Quality, sustainability and timeless style.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${poppins.variable} ${inter.variable}`}>
      <body className={inter.className}>
        <CartProvider>
          <AuthProvider>
            <Header />
            <main className="pt-[96px] min-h-screen">{children}</main>
            <Footer />
            <CheckoutDrawer />
            <WishlistModal />
            <ToastContainer />
          </AuthProvider>
        </CartProvider>
      </body>
    </html>
  );
}
