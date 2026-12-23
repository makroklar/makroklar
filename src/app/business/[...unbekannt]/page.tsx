import { notFound } from 'next/navigation';

// Unbekannte Adressen unter /business; ohne diese Route zeigt Next.js die allgemeine 404-Seite
export default function Page() {
  notFound();
}
