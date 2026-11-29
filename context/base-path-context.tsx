"use client";

import { createContext, useContext } from "react";

const BasePathContext = createContext("");

export function BasePathProvider({
  children,
  basePath,
}: {
  children: React.ReactNode;
  basePath: string;
}) {
  return <BasePathContext.Provider value={basePath}>{children}</BasePathContext.Provider>;
}

export function useBasePath() {
  return useContext(BasePathContext);
}
