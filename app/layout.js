import { Poppins, Inter } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/contexts/CartContext";
import { AuthProvider } from "@/contexts/AuthContext";
import ToastContainer from "@/components/feedback/Toast";
import CartServerSync from "@/components/cart/CartServerSync";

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
    <html
      lang="en"
      className={`${poppins.variable} ${inter.variable}`}
      data-scroll-behavior="smooth"
    >
      <body className={inter.className}>
        <CartProvider>
          <AuthProvider>
            <CartServerSync />
            {children}
            <ToastContainer />
          </AuthProvider>
        </CartProvider>
      </body>
    </html>
  );
}
