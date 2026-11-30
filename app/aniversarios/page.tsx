import type { Metadata } from "next";
import { AnniversariesBoard } from "@/components/anniversaries/AnniversariesBoard";

export const metadata: Metadata = {
  title: "Aniversarios y Cumpleaños | Mi Calendario",
  description:
    "Gestiona cumpleaños, aniversarios y fechas especiales sincronizadas con tu calendario.",
};

export default function AniversariosPage() {
  return <AnniversariesBoard />;
}
