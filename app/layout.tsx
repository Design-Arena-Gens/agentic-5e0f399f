import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Live AI Voice Chat',
  description: 'Real-time conversational voice assistant built with Next.js'
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
