"use client";

import { useCallback, useState } from "react";
import { FiShare2 } from "react-icons/fi";
import ShareSheet, { type ShareTarget } from "./ShareSheet";

/** A "Share" button that opens the share sheet for `target`. */
export default function ShareButton({ target, heading, label = "Share", className = "btn btn-outline-primary btn-sm", disabled = false }: { target: ShareTarget; heading: string; label?: string; className?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} className={className}><FiShare2 aria-hidden className="mr-1.5 inline" />{label}</button>
      <ShareSheet open={open} onClose={close} target={target} heading={heading} />
    </>
  );
}
