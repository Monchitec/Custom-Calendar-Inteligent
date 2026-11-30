import type { Metadata } from "next";
import { MobileMeView } from "@/components/mobile/MobileMeView";

export const metadata: Metadata = {
  title: "Mi Perfil y Ajustes · Mi Calendario",
  description: "Cuenta, apariencia y configuración del calendario.",
};

export default function MePage() {
  return <MobileMeView />;
}
