import type { Metadata } from "next";
import { CalendarBoard } from "@/components/calendar/CalendarBoard";
import { MobileHomeHub } from "@/components/mobile/MobileHomeHub";

export const metadata: Metadata = {
  title: "Calendario · Mi Calendario Personal",
  description:
    "Vista unificada de calendario con eventos, citas, trabajo, colegio, tareas y pagos recurrentes.",
};

export default function HomePage() {
  return (
    <>
      <div className="md:hidden">
        <MobileHomeHub />
      </div>
      <div className="hidden md:flex md:flex-1 md:flex-col">
        <CalendarBoard />
      </div>
    </>
  );
}
