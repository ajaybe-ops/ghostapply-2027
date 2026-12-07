'use client';

import { Toaster } from 'sonner';

export function Providers() {
  return (
    <Toaster
      position="top-right"
      closeButton
      richColors
      toastOptions={{
        className: '!rounded-xl !border-border !font-sans !text-sm !shadow-lift',
      }}
    />
  );
}
