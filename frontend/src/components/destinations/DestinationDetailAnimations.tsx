"use client";

import type { ReactNode } from "react";
import FadeIn from "@/components/motion/FadeIn";

type DestinationDetailAnimationsProps = {
  children: ReactNode;
};

export function DestinationHeroContent({ children }: DestinationDetailAnimationsProps) {
  return <FadeIn delayMs={100}>{children}</FadeIn>;
}

export function DestinationAboutBlock({ children }: DestinationDetailAnimationsProps) {
  return (
    <FadeIn className="lg:col-span-2" delayMs={200}>
      {children}
    </FadeIn>
  );
}

export function DestinationAsideBlock({ children }: DestinationDetailAnimationsProps) {
  return <FadeIn delayMs={280}>{children}</FadeIn>;
}
