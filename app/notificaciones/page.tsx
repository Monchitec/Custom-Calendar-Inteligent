import type { Metadata } from "next";
import { MobileNotificationsView } from "@/components/mobile/MobileNotificationsView";

export const metadata: Metadata = {
  title: "Notificaciones · Mi Calendario",
  description: "Centro de avisos, recordatorios y actividad reciente.",
};

export default function NotificacionesPage() {
  return <MobileNotificationsView />;
}
