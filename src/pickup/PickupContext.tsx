import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const STORAGE_KEY = "apc-pickup-store-v1";

type PickupContextValue = {
  storeId: string | null;
  setStoreId: (storeId: string | null) => void;
};

const PickupContext = createContext<PickupContextValue | null>(null);

function readStored(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw && raw.trim() ? raw : null;
  } catch {
    return null;
  }
}

export function PickupProvider({ children }: { children: ReactNode }) {
  const [storeId, setStoreId] = useState<string | null>(() => readStored());

  useEffect(() => {
    if (storeId) localStorage.setItem(STORAGE_KEY, storeId);
    else localStorage.removeItem(STORAGE_KEY);
  }, [storeId]);

  const value = useMemo(() => ({ storeId, setStoreId }), [storeId]);
  return <PickupContext.Provider value={value}>{children}</PickupContext.Provider>;
}

export function usePickup() {
  const value = useContext(PickupContext);
  if (!value) throw new Error("usePickup must be used within PickupProvider");
  return value;
}
