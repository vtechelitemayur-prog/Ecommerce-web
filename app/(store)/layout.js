import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import CheckoutDrawer from "@/components/checkout/CheckoutDrawer";
import WishlistModal from "@/components/cart/WishlistModal";

export default function StoreLayout({ children }) {
  return (
    <>
      <Header />
      <main className="pt-[96px] min-h-screen">{children}</main>
      <Footer />
      <CheckoutDrawer />
      <WishlistModal />
    </>
  );
}
