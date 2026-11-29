"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { developmentFetch } from "@/lib/development-fetch";
import type { ManagedMedia } from "@/features/content-media/domain/models";

type AspectRatio = "free" | "1:1" | "4:3" | "3:2" | "16:9";
type Rotation = 0 | 90 | 180 | 270;
type Crop = { left: number; top: number; right: number; bottom: number };
type Settings = {
  rotation: Rotation;
  flipX: boolean;
  flipY: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  width: number;
  height: number;
  ratio: AspectRatio;
};
type Props = { media: ManagedMedia; branchId?: string; onSaved: (media: ManagedMedia) => Promise<void> };

const fullCrop: Crop = { left: 0, top: 0, right: 100, bottom: 100 };
let activeEditorHasUnsavedChanges = false;
export const hasUnsavedImageEdits = () => activeEditorHasUnsavedChanges;
export const discardUnsavedImageEdits = () => { activeEditorHasUnsavedChanges = false; };

function defaultSettings(media: ManagedMedia): Settings {
  return { rotation: 0, flipX: false, flipY: false, brightness: 100, contrast: 100, saturation: 100, width: media.width, height: media.height, ratio: "free" };
}

function ratioValue(ratio: AspectRatio, width: number, height: number): number {
  return ratio === "free" ? width / Math.max(1, height) : Number(ratio.split(":")[0]) / Number(ratio.split(":")[1]);
}

export function VisualStudioEditor({ media, branchId, onSaved }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const [settings, setSettings] = useState(() => defaultSettings(media));
  const [crop, setCrop] = useState<Crop>(fullCrop);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const draw = useCallback((next: Settings, bounds: Crop) => {
    const source = image.current;
    const element = canvas.current;
    if (!source || !element) return;

    let sx = source.naturalWidth * bounds.left / 100;
    let sy = source.naturalHeight * bounds.top / 100;
    let sw = Math.max(1, source.naturalWidth * (bounds.right - bounds.left) / 100);
    let sh = Math.max(1, source.naturalHeight * (bounds.bottom - bounds.top) / 100);
    const targetRatio = ratioValue(next.ratio, next.width, next.height);
    if (sw / sh > targetRatio) {
      const croppedWidth = sh * targetRatio;
      sx += (sw - croppedWidth) / 2;
      sw = croppedWidth;
    } else {
      const croppedHeight = sw / targetRatio;
      sy += (sh - croppedHeight) / 2;
      sh = croppedHeight;
    }

    const maxCanvasSide = 4096;
    let width = Math.max(1, Math.min(maxCanvasSide, Math.round(next.width)));
    let height = Math.max(1, Math.min(maxCanvasSide, Math.round(next.height)));
    if (width / height > targetRatio) width = Math.max(1, Math.floor(height * targetRatio));
    else height = Math.max(1, Math.floor(width / targetRatio));
    const pixelLimit = Math.sqrt(Math.min(1, (maxCanvasSide * maxCanvasSide) / (width * height)));
    width = Math.max(1, Math.floor(width * pixelLimit));
    height = Math.max(1, Math.floor(height * pixelLimit));

    element.width = next.rotation % 180 ? height : width;
    element.height = next.rotation % 180 ? width : height;
    const context = element.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, element.width, element.height);
    context.save();
    context.translate(element.width / 2, element.height / 2);
    context.rotate(next.rotation * Math.PI / 180);
    context.scale(next.flipX ? -1 : 1, next.flipY ? -1 : 1);
    context.filter = `brightness(${next.brightness}%) contrast(${next.contrast}%) saturate(${next.saturation}%)`;
    context.drawImage(source, sx, sy, sw, sh, -width / 2, -height / 2, width, height);
    context.restore();
  }, []);

  useEffect(() => {
    const source = new window.Image();
    source.onload = () => {
      image.current = source;
      draw(defaultSettings(media), fullCrop);
    };
    source.onerror = () => setError("Could not load the protected source image.");
    source.src = `/api/dev/management/media/${encodeURIComponent(media.id)}/file`;
    return () => { image.current = null; };
  }, [draw, media]);

  useEffect(() => {
    if (!dirty) return;
    const preventClose = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const confirmNavigation = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement) || target.origin !== window.location.origin || target.href === window.location.href) return;
      if (!window.confirm("Discard unsaved image edits and leave Visual Studio?")) {
        event.preventDefault();
        event.stopPropagation();
      } else activeEditorHasUnsavedChanges = false;
    };
    window.addEventListener("beforeunload", preventClose);
    document.addEventListener("click", confirmNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", preventClose);
      document.removeEventListener("click", confirmNavigation, true);
    };
  }, [dirty]);

  function update(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    setDirty(true);
    activeEditorHasUnsavedChanges = true;
    setMessage("");
    setError("");
    draw(next, crop);
  }

  function updateCrop(key: keyof Crop, value: number) {
    setCrop(current => ({ ...current, [key]: value }));
  }

  function applyCrop() {
    if (crop.right - crop.left < 5 || crop.bottom - crop.top < 5) {
      setError("Crop must retain at least five percent of each source dimension.");
      return;
    }
    setError("");
    setDirty(true);
    activeEditorHasUnsavedChanges = true;
    draw(settings, crop);
  }

  function chooseRatio(ratio: AspectRatio) {
    if (ratio === "free") { update({ ratio }); return; }
    const [widthPart, heightPart] = ratio.split(":").map(Number);
    update({ ratio, height: Math.max(1, Math.round(settings.width * heightPart / widthPart)) });
  }

  function reset() {
    const defaults = defaultSettings(media);
    setSettings(defaults);
    setCrop(fullCrop);
    setDirty(false);
    activeEditorHasUnsavedChanges = false;
    setError("");
    setMessage("Edits reset to the original image.");
    draw(defaults, fullCrop);
  }

  async function save() {
    const element = canvas.current;
    if (!element || !dirty) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const blob = await new Promise<Blob>((resolve, reject) => element.toBlob(value => value ? resolve(value) : reject(new Error("The browser could not encode this derivative.")), "image/png"));
      if (blob.size > 10 * 1024 * 1024) throw new Error("The derivative exceeds the 10 MiB upload limit. Reduce its dimensions.");
      const form = new FormData();
      form.set("file", new File([blob], `${media.id}-derivative.png`, { type: "image/png" }));
      form.set("title", `${media.title} · edited derivative`);
      form.set("description", media.description);
      form.set("altText", media.altText);
      form.set("scope", media.scope);
      form.set("branchId", media.scope === "branch" ? branchId ?? media.branchId ?? "" : "");
      form.set("sourceInformation", `Edited locally from ${media.originalFilename}`);
      form.set("ownershipInformation", media.ownershipInformation);
      form.set("provenance", "edited_photograph");
      form.set("sourceMediaId", media.sourceMediaId ?? media.id);
      form.set("transformationMetadata", JSON.stringify({ rotateDegrees: settings.rotation, flipX: settings.flipX, flipY: settings.flipY, brightness: settings.brightness, contrast: settings.contrast, saturation: settings.saturation, width: element.width, height: element.height, aspectPreset: settings.ratio, crop }));
      const response = await developmentFetch("/api/dev/management/media", { method: "POST", body: form });
      const result = await response.json() as { media?: ManagedMedia; message?: string };
      if (!response.ok || !result.media) throw new Error(result.message ?? "Derivative could not be saved.");
      activeEditorHasUnsavedChanges = false;
      setDirty(false);
      setMessage("Derivative saved as a new internal asset. The source image is unchanged.");
      await onSaved(result.media);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save derivative.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vs-editor" aria-labelledby="vs-editor-title">
      <header className="vs-panel-heading">
        <div><p className="eyebrow">Non-destructive editor</p><h3 id="vs-editor-title">Create a derivative</h3></div>
        <p>Source stays unchanged. Output is a new internal image for review.</p>
      </header>
      {message ? <p role="status" className="content-workspace__feedback content-workspace__feedback--success">{message}</p> : null}
      {error ? <p role="alert" className="content-workspace__feedback content-workspace__feedback--error">{error}</p> : null}
      <div className="vs-editor__canvas"><canvas ref={canvas} aria-label={`Edited preview of ${media.title}`} /></div>
      <div className="vs-editor__controls">
        <label className="form-field">Aspect preset<select value={settings.ratio} onChange={event => chooseRatio(event.target.value as AspectRatio)}><option value="free">Free crop</option><option value="1:1">Square 1:1</option><option value="4:3">Landscape 4:3</option><option value="3:2">Landscape 3:2</option><option value="16:9">Wide 16:9</option></select></label>
        <label className="form-field">Output width<input type="number" min="1" max="4096" value={settings.width} onChange={event => update({ width: Number(event.target.value) })} /></label>
        <label className="form-field">Output height<input type="number" min="1" max="4096" value={settings.height} onChange={event => update({ height: Number(event.target.value) })} /></label>
        <div className="vs-control-group" role="group" aria-label="Rotate image"><span>Rotate</span>{([90, 180, 270] as const).map(degrees => <button type="button" className="button-secondary" key={degrees} onClick={() => update({ rotation: ((settings.rotation + degrees) % 360) as Rotation })}>{degrees === 90 ? "↻" : degrees === 180 ? "↕" : "↺"} {degrees}°</button>)}</div>
        <div className="vs-control-group" role="group" aria-label="Flip image"><button type="button" className="button-secondary" aria-pressed={settings.flipX} onClick={() => update({ flipX: !settings.flipX })}>Flip horizontal</button><button type="button" className="button-secondary" aria-pressed={settings.flipY} onClick={() => update({ flipY: !settings.flipY })}>Flip vertical</button></div>
        {(["brightness", "contrast", "saturation"] as const).map(key => <label className="form-field vs-slider" key={key}>{key[0].toUpperCase() + key.slice(1)} <output>{settings[key]}%</output><input type="range" min="0" max="200" value={settings[key]} onChange={event => update({ [key]: Number(event.target.value) })} /></label>)}
        <fieldset className="vs-crop"><legend>Crop edges (%)</legend>{(["left", "top", "right", "bottom"] as const).map(key => <label className="form-field" key={key}>{key}<input type="number" min="0" max="100" value={crop[key]} onChange={event => updateCrop(key, Number(event.target.value))} /></label>)}<button type="button" className="button-secondary" onClick={applyCrop}>Preview crop</button></fieldset>
      </div>
      <div className="vs-editor__actions"><button type="button" className="button-secondary" onClick={reset} disabled={busy}>Reset</button><button type="button" className="button-primary" onClick={() => void save()} disabled={!dirty || busy}>{busy ? "Saving derivative…" : "Save as new derivative"}</button></div>
      {dirty ? <p className="content-muted" role="status">Unsaved edits are in this preview only. Save as a new asset or reset before leaving.</p> : null}
    </section>
  );
}
