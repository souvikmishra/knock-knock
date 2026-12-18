"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// When the clipboard isn't available: the changes in a box to copy by hand (not a dialog: the bench stays usable).
export function CopyBox({ text, onClose }: { text: string; onClose(): void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    area.current?.focus();
    area.current?.select();
  }, [text]);
  return (
    <div
      role="region"
      aria-label="Changes to copy"
      className="fixed right-4 bottom-4 z-50 mr-[env(safe-area-inset-right)] mb-[env(safe-area-inset-bottom)] w-[min(460px,calc(100%-32px))] rounded-[8px] border bg-background p-4"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }}
    >
      <p className="m-0 mb-2 text-[13px] text-muted-foreground text-pretty">Copy this and paste it into the chat:</p>
      <Textarea
        ref={area}
        readOnly
        value={text}
        aria-label="Changes and notes"
        className="max-h-[50vh] min-h-55 rounded-[6px] font-mono text-xs leading-normal"
      />
      <div className="mt-3 flex justify-end">
        <Button variant="outline" className="h-8 rounded-[6px] px-3 text-[13px]" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
