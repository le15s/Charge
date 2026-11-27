"use client";

import { sectionOf, type SectionId } from "@/lib/sections";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import NavProgress from "./NavProgress";

const Ctx = createContext<SectionId>("home");
export const useSection = () => useContext(Ctx);

/** Wraps the whole signed-in app and tells the CSS which section you are in (data-section). Every section looks the same now. */
export default function SectionShell({ children }: { children: React.ReactNode }) {
  const section = sectionOf(usePathname() ?? "/");
  return (
    <Ctx.Provider value={section}>
      <div data-section={section} className="min-h-screen bg-body dark:bg-darkmode-body lg:flex">
        <NavProgress />
        {children}
      </div>
    </Ctx.Provider>
  );
}
