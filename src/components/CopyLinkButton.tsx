"use client";

import { useState } from "react";

// Copies the project's full address to the clipboard.
export function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className="menu-item" role="menuitem" onClick={copy}>
      {copied ? "Link copied" : "Copy project link"}
    </button>
  );
}
