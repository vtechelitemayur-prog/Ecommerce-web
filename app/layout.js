import { Poppins, Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import CheckoutDrawer from "@/components/CheckoutDrawer";
import WishlistModal from "@/components/WishlistModal";
import ToastContainer from "@/components/Toast";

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
