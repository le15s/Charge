"use client";

import type { ChatShare } from "@/lib/chat-client";
import { KIND_LABEL, sharePath } from "@/lib/share-ui";
import Link from "next/link";
import { FiChevronRight } from "react-icons/fi";
import { KindIcon, RatingLine } from "./ShareBits";

/** A shared workout, plan or week of meals as it looks inside a chat bubble. */
export default function ShareCard({ share, body }: { share: ChatShare; body: string }) {
  if (share.gone) {
    return (
      <span className="block rounded-xl border border-dashed border-current px-3 py-2 text-left">
        <span className="block text-sm font-semibold">{body}</span>
        <span className="mt-0.5 block text-xs">This isn&apos;t available any more.</span>
      </span>
    );
  }
  return (
    <Link href={sharePath(share.id)} className="block w-[min(17.5rem,100%)] min-w-[13rem] rounded-xl bg-black/15 px-3 py-2.5 text-left text-inherit no-underline transition-colors hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide"><KindIcon kind={share.kind} />{KIND_LABEL[share.kind]}</span>
      <span className="line-clamp-2 block break-words text-[15px] font-bold leading-snug">{share.title}</span>
      <span className="mt-0.5 block text-xs">{share.line}</span>
      <span className="mt-1.5 flex items-center justify-between gap-2 text-xs"><span className="truncate">by @{share.author}</span><RatingLine avg={share.avg} count={share.count} /></span>
      <span className="mt-2 flex items-center justify-between rounded-lg bg-black/20 px-2.5 py-1.5 text-sm font-semibold">Open<FiChevronRight aria-hidden /></span>
    </Link>
  );
}
