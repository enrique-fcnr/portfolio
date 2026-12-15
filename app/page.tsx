import { About } from "@/components/about";
import { Awards } from "@/components/awards";
import { Contact } from "@/components/contact";
import { Hero } from "@/components/hero";
import { Path } from "@/components/path";
import { Projects } from "@/components/projects";
import { Tools } from "@/components/tools";

export default function Home() {
  return (
    <>
      <main>
        <Hero />
        <About />
        <Projects />
        <Awards />
        <Path />
        <Tools />
      </main>
      <Contact />
    </>
  );
}
