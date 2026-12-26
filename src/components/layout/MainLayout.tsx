import type { ReactNode } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/sections/Footer";
import { BackToTop } from "@/components/BackToTop";

export const MainLayout = ({ children, variant, className, showFooter = true }: {
  children: ReactNode; variant: "home" | "detail"; className: string; showFooter?: boolean;
}) => (
  <div className={`min-h-screen ${className}`}>
    <Navbar variant={variant} />
    <main>{children}</main>
    {showFooter && <><Footer /><BackToTop /></>}
  </div>
);
