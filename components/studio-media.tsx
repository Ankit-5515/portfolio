"use client";

import { useState, useTransition, type ChangeEvent } from "react";
import Image from "next/image";
import { File as FileIcon, ImagePlus } from "lucide-react";
import { uploadMedia } from "@/app/admin/actions";
import type { MediaAsset } from "@/lib/media";
import styles from "./studio-editing.module.css";

export type MediaKind = "image" | "pdf" | "model";
export type ApplyUpload = (file: File, applied: (url: string) => void, kind: MediaKind) => Promise<string | undefined>;
export const imageTypes = "image/jpeg,image/png,image/webp,image/avif";
const accepted = { image: imageTypes, pdf: "application/pdf,.pdf", model: "model/gltf-binary,.glb" };
const supported = `${imageTypes},application/pdf,.pdf,video/mp4,video/webm,model/gltf-binary,.glb`;

export function matchesMediaKind(asset: MediaAsset, kind: MediaKind) {
  if (kind === "image") return asset.type.startsWith("image/");
  if (kind === "pdf") return asset.type === "application/pdf";
  return asset.type === "model/gltf-binary";
}

function safeUrl(value: string) {
  if (value !== value.trim() || /[\r\n\t]/.test(value)) return "";
  if (/^\/(?![/\\])[^\\]*$/.test(value)) return value;
  try { return new URL(value).protocol === "https:" ? value : ""; }
  catch { return ""; }
}

function ImagePreview({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <p className={styles.filePlaceholder}>Image preview unavailable</p>
    : <Image className={styles.previewImage} src={url} width={480} height={270} alt={alt}
        unoptimized onError={() => setFailed(true)} />;
}

export const uploadAsset = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return uploadMedia(form);
};

export function FilePicker({ accept, text, choose }: {
  accept: string;
  text: string;
  choose: (file: File) => void;
}) {
  function selected(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (file) choose(file);
  }
  return <label className={`button ${styles.filePicker}`}>
    <ImagePlus size={15} aria-hidden="true" />
    {text}
    <input type="file" accept={accept} onChange={selected} />
  </label>;
}

export function MediaField({ label, value, kind, media, set, upload, portrait }: {
  label: string;
  value: string;
  kind: MediaKind;
  media: MediaAsset[];
  set: (value: string) => void;
  upload: ApplyUpload;
  portrait?: boolean;
}) {
  const [status, setStatus] = useState({ message: "", error: false });
  const available = media.filter(asset => matchesMediaKind(asset, kind));
  const url = safeUrl(value);
  const fileType = kind === "image" ? "image" : kind === "pdf" ? "PDF" : "GLB model";
  return <fieldset className={styles.mediaField} data-portrait={portrait}>
    <legend>{label}</legend>
    {portrait && <p className={styles.help}>This 4:5 portrait appears to the left of your biography and above it on phones.</p>}
    {url && kind === "image" &&
      <ImagePreview key={url} url={url} alt={`${label} preview`} />}
    {url && kind !== "image" && <a className={styles.attachedFile} href={url} target="_blank" rel="noreferrer">
      <FileIcon size={16} aria-hidden="true" /> Open attached {fileType}
    </a>}
    <div className="studio-row">
      <FilePicker accept={accepted[kind]} text={value ? `Replace ${fileType}` : `Upload ${fileType}`}
        choose={async file => {
          setStatus({ message: "", error: false });
          const error = await upload(file, set, kind);
          setStatus({ message: error || "Attached to this draft.", error: !!error });
        }} />
      {value && <button type="button" className="button small" onClick={() => {
        set(""); setStatus({ message: "", error: false });
      }}>Remove</button>}
    </div>
    {available.length > 0 && <label>Choose from media library
      <select value="" onChange={event => { set(event.target.value); setStatus({ message: "", error: false }); }}>
        <option value="" disabled>Select a file</option>
        {available.map(asset => <option key={asset.name} value={asset.url}>{asset.originalName}</option>)}
      </select>
    </label>}
    <label>{label} URL
      <input value={value} placeholder="https://… or /path" onChange={event => {
        set(event.target.value); setStatus({ message: "", error: false });
      }} />
    </label>
    {status.message && <p className="studio-status" role={status.error ? "alert" : "status"}>{status.message}</p>}
  </fieldset>;
}

function MediaCard({ asset }: { asset: MediaAsset }) {
  const [copied, setCopied] = useState("");
  const url = safeUrl(asset.url);
  return <li className={styles.assetCard}>
    {url && asset.type.startsWith("image/")
      ? <ImagePreview url={url} alt={asset.originalName} />
      : <p className={styles.filePlaceholder}><FileIcon size={18} aria-hidden="true" /> {asset.type || "Media"}</p>}
    <strong title={asset.originalName}>{asset.originalName}</strong>
    <input className={styles.assetPath} aria-label={`URL for ${asset.originalName}`} readOnly value={asset.url}
      onFocus={event => event.currentTarget.select()} />
    <div className="studio-row">
      {url && <a className="button small" href={url} target="_blank" rel="noreferrer">Open</a>}
      <button type="button" className="button small" onClick={async () => {
        try { await navigator.clipboard.writeText(asset.url); setCopied("URL copied."); }
        catch { setCopied("Select the URL above to copy it."); }
      }}>Copy URL</button>
    </div>
    {copied && <p role="status" className={styles.help}>{copied}</p>}
  </li>;
}

export function MediaUpload({ media = [] }: { media?: MediaAsset[] }) {
  const [assets, setAssets] = useState(media);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState({ text: "", error: false });
  return <div className={styles.mediaLibrary}>
    <fieldset disabled={pending} className={styles.libraryTools}>
      <FilePicker accept={supported} text={pending ? "Uploading…" : "Upload media"}
        choose={file => start(async () => {
          setStatus({ text: "", error: false });
          try {
            const result = await uploadAsset(file);
            if (result.file) {
              const asset = result.file;
              setAssets(current => [asset, ...current.filter(item => item.name !== asset.name)]);
              setStatus({ text: `${asset.originalName} is ready to use.`, error: false });
            } else setStatus({ text: result.error || "Upload failed.", error: true });
          } catch { setStatus({ text: "Studio could not reach the server.", error: true }); }
        })} />
      <p className={styles.help}>Upload files up to 4 MB. Choose uploaded files in any matching content field.</p>
    </fieldset>
    <p className="studio-status" role={status.error ? "alert" : "status"}>{status.text}</p>
    {assets.length
      ? <ul className={styles.assets}>{assets.map(asset => <MediaCard key={asset.name} asset={asset} />)}</ul>
      : <p className={styles.help}>Your media library is empty.</p>}
  </div>;
}
