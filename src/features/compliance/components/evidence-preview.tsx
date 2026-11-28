"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import Image from "next/image";

export type EvidencePreviewItem = {
  id: string;
  original_filename: string;
  media_type: string;
  byte_size: number;
  version: number;
  source_information: string;
};

export function EvidencePreview({ item, onClose }: { item: EvidencePreviewItem; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "unsupported">("loading");
  const supported = ["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(item.media_type);

  useEffect(() => {
    let objectUrl = "";
    const controller = new AbortController();
    if (!supported) return () => controller.abort();
    const protectedUrl = `/api/dev/governance/compliance/evidence/${encodeURIComponent(item.id)}/file?preview=1`;
    void fetch(protectedUrl, { credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Evidence preview unavailable.");
        const type = response.headers.get("content-type")?.split(";")[0];
        if (type !== item.media_type) throw new Error("Evidence preview type did not match its metadata.");
        return item.media_type === "application/pdf" ? null : response.blob();
      })
      .then(blob => {
        objectUrl = blob ? URL.createObjectURL(blob) : protectedUrl;
        setUrl(objectUrl);
        setStatus("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => { controller.abort(); if (objectUrl && item.media_type !== "application/pdf") URL.revokeObjectURL(objectUrl); };
  }, [item.id, item.media_type, supported]);

  const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") onClose();
  };

  return <div className="evidence-preview-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="evidence-preview" role="dialog" aria-modal="true" aria-labelledby="evidence-preview-title" onKeyDown={closeOnEscape}>
      <header className="evidence-preview__header"><div><p className="eyebrow">Private local evidence · Version {item.version}</p><h2 id="evidence-preview-title">{item.original_filename}</h2></div><button className="text-button" type="button" onClick={onClose} autoFocus>Close preview</button></header>
      <dl className="evidence-preview__metadata"><div><dt>Format</dt><dd>{item.media_type}</dd></div><div><dt>File size</dt><dd>{Math.ceil(item.byte_size / 1024)} KB</dd></div><div><dt>Source information</dt><dd>{item.source_information || "Not provided"}</dd></div></dl>
      <div className="evidence-preview__body" aria-live="polite">
        {!supported ? <p role="status">This format cannot be previewed. Use the authorized download instead.</p> : null}
        {supported && status === "loading" ? <p role="status">Loading protected preview…</p> : null}
        {supported && status === "error" ? <p role="alert">Preview could not be loaded. Check your access or download the private file.</p> : null}
        {status === "ready" && item.media_type === "application/pdf" ? <iframe title={`Preview of ${item.original_filename}`} src={url} /> : null}
        {status === "ready" && item.media_type.startsWith("image/") ? <Image src={url} alt={`Evidence preview: ${item.original_filename}`} width={1400} height={1000} unoptimized /> : null}
      </div>
      <footer className="evidence-preview__footer"><a className="button-secondary" href={`/api/dev/governance/compliance/evidence/${encodeURIComponent(item.id)}/file`} download={item.original_filename}>Download private file</a></footer>
    </section>
  </div>;
}
