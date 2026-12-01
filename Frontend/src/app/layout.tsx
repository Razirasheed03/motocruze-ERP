import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/providers/auth-provider';
import { BranchProvider } from '@/providers/branch-provider';

export const metadata: Metadata = {
  title: 'MotoCruze – Business Management',
  description: 'Internal business management platform for MotoCruze',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <AuthProvider>
          <BranchProvider>
            {children}
          </BranchProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
