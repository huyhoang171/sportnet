import React, { createContext, useContext, useRef } from 'react';

interface TabRefreshContextType {
  homeTabRefreshRef: React.MutableRefObject<(() => void) | null>;
}

const TabRefreshContext = createContext<TabRefreshContextType | null>(null);

export function TabRefreshProvider({ children }: { children: React.ReactNode }) {
  const homeTabRefreshRef = useRef<(() => void) | null>(null);

  return (
    <TabRefreshContext.Provider value={{ homeTabRefreshRef }}>
      {children}
    </TabRefreshContext.Provider>
  );
}

export function useTabRefresh() {
  const context = useContext(TabRefreshContext);
  if (!context) {
    throw new Error('useTabRefresh must be used within a TabRefreshProvider');
  }
  return context;
}
