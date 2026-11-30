import type { Metadata } from "next";
import { CalendarBoard } from "@/components/calendar/CalendarBoard";

export const metadata: Metadata = {
  title: "Calendario · Mi Calendario Personal",
  description:
    "Vista de calendario mensual y semanal con eventos, tareas, pagos y aniversarios.",
};

export default function CalendarioPage() {
  return <CalendarBoard mobileFocused />;
}
