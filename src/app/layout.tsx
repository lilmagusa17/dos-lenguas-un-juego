import type { Metadata, Viewport } from 'next';
import { Nunito } from 'next/font/google';
import './globals.css';

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['400', '700', '800', '900'],
  display: 'swap',
  variable: '--font-nunito',
});

export const metadata: Metadata = {
  title: 'Dos lenguas, un juego',
  description: 'El diccionario vivo del juego: escanea una carta y mira la seña en LSC.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#eaf6ff',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // es-CO, not plain es: the interface is Colombian Spanish and a screen reader
  // should say it that way.
  return (
    <html lang="es-CO" className={nunito.variable}>
      <body style={{ fontFamily: 'var(--font-nunito), system-ui, sans-serif' }}>{children}</body>
    </html>
  );
}
