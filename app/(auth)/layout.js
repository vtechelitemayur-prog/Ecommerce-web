import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

export default function AuthLayout({ children }) {
  return (
    <>
      <Header />
      <main className="pt-[96px] min-h-screen">{children}</main>
      <Footer />
    </>
  );
}
