import { Link } from "react-router-dom";
import { FaAngleLeft } from "react-icons/fa";
import Breadcrumbs from "../../../components/Breadcrumbs";
import Footer from "../../../components/2Footer";
import { usePageMeta } from "../../../hooks/usePageMeta";
import Navbar from "../../../pages/homePage/Navbar";
import { SavedCardsPanel } from "../components/SavedCardsPanel";

// /account/saved-cards (saved_cards_plan.md, mock 7). Signed-in only (App.tsx).
const SavedCardsPage = () => {
  usePageMeta({ title: "Saved cards | TravelMate", description: "Your saved cards and the devices that confirm payments with Face ID." });
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6FA]">
      <Navbar />
      <div className="mx-auto mt-24 w-full max-w-[45rem] px-4 pb-16">
        <Link to="/account" className="mb-3 flex items-center gap-3 text-2xl font-semibold text-[#181818] md:hidden">
          <FaAngleLeft aria-hidden /> Saved cards
        </Link>
        <div className="hidden md:block">
          <Breadcrumbs items={[{ name: "Home", link: "/" }, { name: "Account", link: "/account" }, { name: "Saved cards" }]} />
        </div>
        <h1 className="mt-4 mb-4.5 hidden text-[1.75rem] font-bold text-[#181818] md:block">Saved cards</h1>
        <SavedCardsPanel />
      </div>
      <Footer />
    </div>
  );
};

export default SavedCardsPage;
