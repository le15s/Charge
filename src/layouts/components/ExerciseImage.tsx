"use client";

import { exerciseImage, hasPhotos } from "@/lib/labels";
import { useState } from "react";

export default function ExerciseImage({ id, index = 0, className = "h-12 w-12" }: { id: string; index?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !hasPhotos(id)) return <span aria-hidden className={`${className} inline-block shrink-0 bg-light dark:bg-darkmode-light`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={exerciseImage(id, index)} alt="" loading="lazy" onError={() => setFailed(true)} className={`${className} shrink-0 bg-light object-cover grayscale dark:bg-darkmode-light`} />;
}
