import type { ReactNode } from 'react';
import { GuestLayout } from '@/areas/guest/GuestLayout';

// Echte Speisekarten: Den Stand („zuletzt geändert am …“) zeigt jede Seite aus ihren Daten an
export default function RestaurantLayout({ children }: { children: ReactNode }) {
  return <GuestLayout lastUpdated={null}>{children}</GuestLayout>;
}
