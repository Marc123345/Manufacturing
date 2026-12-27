import Nav from '@/components/navigation/Nav';
import ChapterNav from '@/components/navigation/ChapterNav';
import BottomBar from '@/components/navigation/BottomBar';
import Footer from '@/components/navigation/Footer';
import ExperienceRoot from '@/components/experience/ExperienceRoot';
import Journey from '@/components/sections/Journey';
import Applications from '@/components/sections/Applications';
import MaterialLibrary from '@/components/sections/MaterialLibrary';
import SupplyChain from '@/components/sections/SupplyChain';
import Closing from '@/components/sections/Closing';

export default function Home() {
  return (
    <>
      <ExperienceRoot />
      <Nav />
      <ChapterNav />
      <BottomBar />
      <main id="main" className="relative z-10">
        <Journey />
        <Applications />
        <MaterialLibrary />
        <SupplyChain />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
