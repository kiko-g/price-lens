"use client"

import dynamic from "next/dynamic"

// The product data inspector is only mounted when its drawer opens.
export const CodeShowcase = dynamic(() => import("./code-showcase-content").then((module) => module.CodeShowcase), {
  loading: () => <div aria-busy="true" className="bg-muted h-16 rounded-xl" />,
})
