import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { WorkspaceProvider, useWorkspace } from '@/src/hooks/useWorkspace';

function ThemeSyncedToaster() {
  const { preferences } = useWorkspace();
  return (
    <Toaster
      theme={preferences.theme}
      position="bottom-right"
      richColors
      closeButton
    />
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <BrowserRouter>
      <WorkspaceProvider>
        {children}
        <ThemeSyncedToaster />
      </WorkspaceProvider>
    </BrowserRouter>
  );
}
