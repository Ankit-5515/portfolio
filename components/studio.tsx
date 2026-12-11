"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { saveDraft } from "@/app/admin/actions";
import { contentSchema, roomSchema, sections, type Content } from "@/lib/content";
import type { MediaAsset } from "@/lib/media";
import { Exhibition } from "./exhibition";
import { MediaField, FilePicker, imageTypes, matchesMediaKind, uploadAsset, type ApplyUpload, type MediaKind } from "./studio-media";
import styles from "./studio-editing.module.css";

export { MediaUpload } from "./studio-media";

const record = { title: "", subtitle: "", description: "", link: "", image: "" };
const defaults: Record<string, unknown> = {
  projects: { ...record, slug: "new-project", category: "", status: "Draft", tags: [], featured: false,
    visible: false, features: [], approach: "", github: "", gallery: [] },
  rooms: { slug: "new-room", title: "", description: "", project: "", link: "", visible: false,
    color: "#ff5436", camera: [3.8, 2.6, 6.9], target: [0, 2, -2], fov: 44, duration: 1,
    model: "", modelPosition: [0, 1.2, -2.2], modelRotation: [0, 0, 0], modelScale: 1, image: "" },
  navigation: { label: "", href: "" },
  testimonials: { ...record, consent: false },
  sections: "about",
};
const labels: Record<string, string> = {
  profile: "Profile and introduction",
  github: "GitHub",
  linkedin: "LinkedIn",
  seo: "Search and sharing preview",
  intro: "Introduction",
  file: "Résumé PDF",
  model: "3D model",
  fov: "Field of view",
  gallery: "Gallery images",
};
const mediaKinds: Record<string, MediaKind> = { image: "image", file: "pdf", model: "model" };
const fixedArrays = new Set(["camera", "target", "modelPosition", "modelRotation"]);
const numberFields = new Set(["X", "Y", "Z", "fov", "duration", "modelScale"]);
const longTextFields = new Set(["about", "description", "intro", "approach"]);

function format(value: string) {
  return labels[value] || value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, letter => letter.toUpperCase());
}

function download(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name === "portfolio" ? "portfolio.json" : `portfolio-${name}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataExport({ name, data }: { name: string; data: unknown }) {
  return <button type="button" className="button" onClick={() => download(name, data)}>Export {name}</button>;
}

function itemFor(name: string, items: unknown[]) {
  if (["tags", "features", "gallery"].includes(name)) return "";
  if (name !== "rooms" && name !== "projects") return defaults[name] ?? record;
  const base = defaults[name] as typeof record & { slug: string };
  const slugs = new Set(items.map(item => (item as { slug: string }).slug));
  let slug = base.slug;
  let suffix = 2;
  while (slugs.has(slug)) slug = `${base.slug}-${suffix++}`;
  return { ...base, slug };
}

type Update = (change: (value: unknown) => unknown) => void;
type EditingMedia = {
  media: MediaAsset[];
  upload: ApplyUpload;
};
type FieldProps = EditingMedia & {
  name: string;
  value: unknown;
  update: Update;
  mediaKind?: MediaKind;
  label?: string;
  aboutPhoto?: ReactNode;
  entranceRoom?: Content["rooms"][number];
  hiddenFields?: string[];
};

function Field(props: FieldProps) {
  const { name, value, update, media, upload, mediaKind, aboutPhoto, hiddenFields } = props;
  const label = props.label || format(name);
  const set = (value: unknown) => update(() => value);
  if (Array.isArray(value)) return <ListField {...props} label={label} value={value} />;
  if (value !== null && typeof value === "object") {
    const aboutPage = name === "about" && Boolean(aboutPhoto);
    const entries = Object.entries(value).filter(([key]) => !hiddenFields?.includes(key));
    return <fieldset className={styles.group} id={aboutPage ? "about" : undefined}>
      <legend>{label}</legend>
      {aboutPage && aboutPhoto}
      {entries.map(([key, item]) => <Field key={key} name={key} value={item} media={media}
        label={aboutPage && key === "image" ? "Cover image" : undefined}
        aboutPhoto={name === "pages" && key === "about" ? aboutPhoto : undefined}
        upload={upload} update={change => update(current => {
          const fields = current as Record<string, unknown>;
          return { ...fields, [key]: change(fields[key]) };
        })} />)}
    </fieldset>;
  }
  if (typeof value === "boolean") return <label className="check">
    <input type="checkbox" checked={value} onChange={event => set(event.target.checked)} />{label}
  </label>;
  if (typeof value === "number" || numberFields.has(name)) return <label>{label}
    <input type="number" step="any" value={String(value)} onChange={event => {
      const input = event.currentTarget;
      set(input.value === "" ? "" : input.valueAsNumber);
    }} />
  </label>;
  const text = String(value ?? "");
  const kind = mediaKind || mediaKinds[name];
  if (kind) return <MediaField kind={kind} label={label} value={text} set={set} media={media} upload={upload} />;
  if (name === "Section" || name === "font") {
    const options = name === "font" ? ["Manrope", "Inter", "system"] : sections;
    return <label>{label}
      <select value={text} onChange={event => set(event.target.value)}>
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
    </label>;
  }
  if (longTextFields.has(name)) return <label>{label}
    <textarea rows={3} value={text} onChange={event => set(event.target.value)} />
  </label>;
  return <label>{label}<input value={text} onChange={event => set(event.target.value)} /></label>;
}

function ListField({ name, label, value, update, media, upload, entranceRoom }: FieldProps & { value: unknown[] }) {
  const dragged = useRef<number | null>(null);
  const [galleryError, setGalleryError] = useState("");
  const fixed = fixedArrays.has(name);
  const gallery = name === "gallery";
  const entranceIndex = entranceRoom ? value.indexOf(entranceRoom) : -1;

  function move(from: number, to: number) {
    if (to < 0 || to >= value.length || from === to) return;
    const copy = [...value];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    update(() => copy);
  }

  function append(item: unknown) {
    update(current => [...(current as unknown[]), item]);
  }

  return <fieldset className="studio-list">
    <legend>{label}</legend>
    {value.map((item, index) => <div className="studio-record" key={index}
      onDragOver={event => { if (dragged.current !== null) event.preventDefault(); }}
      onDrop={event => {
        if (dragged.current === null) return;
        event.preventDefault();
        event.stopPropagation();
        move(dragged.current, index);
        dragged.current = null;
      }}>
      {!fixed && <div className="studio-row">
        <span draggable onDragStart={event => {
          dragged.current = index;
          event.dataTransfer.setData("text/plain", String(index));
        }} onDragEnd={() => { dragged.current = null; }} className="drag-handle" aria-hidden="true">↕ Drag</span>
        <button type="button" className="button small" onClick={() => move(index, index - 1)}
          disabled={index === 0} aria-label={`Move ${name} item ${index + 1} up`}>↑</button>
        <button type="button" className="button small" onClick={() => move(index, index + 1)}
          disabled={index === value.length - 1} aria-label={`Move ${name} item ${index + 1} down`}>↓</button>
        <button type="button" className="button small"
          onClick={() => update(current => (current as unknown[]).filter((_, i) => i !== index))}>Remove item</button>
      </div>}
      {index === entranceIndex && <p className={styles.help}>This room opens the exhibition in 3D.</p>}
      <Field name={name === "sections" ? "Section" : fixed ? ["X", "Y", "Z"][index] : `Item ${index + 1}`}
        label={gallery ? `Gallery image ${index + 1}` : undefined} mediaKind={gallery ? "image" : undefined}
        hiddenFields={name === "rooms" ? ["image"] : undefined}
        value={item} media={media} upload={upload} update={change => update(current =>
          (current as unknown[]).map((old, i) => i === index ? change(old) : old))} />
    </div>)}
    {!fixed && <div className="studio-row">
      {gallery && <FilePicker accept={imageTypes} text="Add gallery image" choose={async file => {
        setGalleryError("");
        const error = await upload(file, append, "image");
        if (error) setGalleryError(error);
      }} />}
      <button className="button" type="button" onClick={() => append(itemFor(name, value))}>
        {gallery ? "Add image link" : "Add item"}
      </button>
    </div>}
    {galleryError && <p className="studio-status" role="alert">{galleryError}</p>}
  </fieldset>;
}

export function StudioEditor({ data, field, version, restore = false, media = [] }: {
  data: Content;
  field?: keyof Content;
  version: string | null;
  restore?: boolean;
  media?: MediaAsset[];
}) {
  const [draft, setDraft] = useState(data);
  const [expected, setExpected] = useState(version);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState({ text: "", error: false });
  const [imported, setImported] = useState<Content | null>(null);
  const [scenePreview, setScenePreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [assets, setAssets] = useState(media);
  const uploadingRef = useRef(false);
  const busy = pending || uploading;
  const previewRooms = scenePreview ? roomSchema.array().safeParse(draft.rooms) : null;
  const visibleProjects = field === "rooms" ? draft.projects.filter(project => project.visible) : [];
  function visibleRoom(room: Content["rooms"][number]) {
    return room.visible && (!room.project || visibleProjects.some(project => project.slug === room.project));
  }

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); }
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  function markDirty() {
    setDirty(true);
    setStatus({ text: "", error: false });
  }

  const upload: ApplyUpload = async (file, applied, kind) => {
    if (uploadingRef.current) return "Wait for the current upload to finish.";
    uploadingRef.current = true;
    setUploading(true);
    setStatus({ text: "", error: false });
    try {
      const result = await uploadAsset(file);
      if (!result.file) return result.error || "Upload failed.";
      const asset = result.file;
      setAssets(current => [asset, ...current.filter(item => item.name !== asset.name)]);
      if (!matchesMediaKind(asset, kind)) return "This file was added to the media library. Choose a compatible file for this field.";
      applied(asset.url);
      return undefined;
    } catch { return "Studio could not reach the server."; }
    finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  };

  function persist(publish: boolean) {
    if (uploadingRef.current || pending) return;
    const result = contentSchema.safeParse({
      ...draft,
      projects: draft.projects.map(project => ({ ...project, gallery: project.gallery.filter(Boolean) })),
    });
    if (!result.success) {
      setStatus({ text: result.error.issues.map(issue => `${issue.path.join(".")} — ${issue.message}`)
        .slice(0, 8).join("\n"), error: true });
      return;
    }
    if (publish && !confirm("Publish these changes to the public portfolio and exhibition?")) return;
    setStatus({ text: "", error: false });
    start(async () => {
      try {
        const saved = await saveDraft(result.data, publish, expected);
        if (saved.version) {
          setExpected(saved.version);
          setDraft(result.data);
          setDirty(false);
        }
        setStatus({ text: saved.error || saved.message || "", error: !!saved.error });
      } catch { setStatus({ text: "Studio could not reach the server.", error: true }); }
    });
  }

  return <div className="studio-editor">
    <div className={styles.actions}>
      <div className="studio-row">
        <button type="button" disabled={busy} className="button" onClick={() => persist(false)}>
          {restore ? "Restore into draft" : "Save draft"}
        </button>
        {!restore && <button type="button" disabled={busy} className="button primary"
          onClick={() => persist(true)}>Publish</button>}
        {!restore && (dirty || busy
          ? <button type="button" className="button" disabled>Preview saved draft</button>
          : <Link className="button" href="/admin/preview" prefetch={false}>Preview saved draft</Link>)}
        <DataExport name={field || "portfolio"} data={field ? draft[field] : draft} />
      </div>
      {status.text
        ? <p className="studio-status" role={status.error ? "alert" : "status"}>{status.text}</p>
        : <p className={styles.help} role="status">
            {uploading ? "Uploading media…" : pending ? "Saving…" : dirty ? "Save your edits to preview the draft." :
              "Save a private draft or publish your edits to the public site."}
          </p>}
    </div>
    <fieldset className={styles.editingFields} disabled={busy}>
      {!restore && field && <Field name={field} value={draft[field]} media={assets} upload={upload}
        hiddenFields={field === "profile" ? ["image", "entrance"] : undefined}
        entranceRoom={field === "rooms" ? draft.rooms.find(visibleRoom) : undefined}
        aboutPhoto={field === "pages" ? <MediaField kind="image" portrait label="Owner photo" value={draft.profile.image}
          media={assets} upload={upload} set={image => {
            setDraft(current => ({ ...current, profile: { ...current.profile, image } }));
            markDirty();
          }} /> : undefined}
        update={change => {
          setDraft(current => ({ ...current, [field]: change(current[field]) }));
          markDirty();
        }} />}
      {!field && !restore && <label>Import content JSON<input type="file" accept=".json,application/json"
        onChange={async event => {
          const file = event.currentTarget.files?.[0];
          if (!file) return;
          setImported(null);
          try {
            if (file.size > 2_000_000) throw new Error("large import");
            setImported(contentSchema.parse(JSON.parse(await file.text())));
            setStatus({ text: "Import validated. Review the summary before replacing your draft.", error: false });
          } catch {
            setStatus({ text: "Choose a valid version 1 portfolio backup under 2 MB.", error: true });
          }
        }} /></label>}
      {imported && <div className="studio-record">
        <p>{imported.profile.name} · {imported.projects.length} projects · {imported.rooms.length} rooms</p>
        <button type="button" className="button" onClick={() => {
          if (!confirm("Replace the current editor content with this import?")) return;
          setDraft(imported);
          setImported(null);
          markDirty();
        }}>Use imported snapshot</button>
      </div>}
    </fieldset>
    {field === "theme" && <div className="studio-preview"
      style={{ background: draft.theme.background, color: draft.theme.text }}>
      <h2>{draft.profile.headline}</h2><p style={{ color: draft.theme.accent }}>Exhibition appearance preview</p>
    </div>}
    {field === "rooms" && <div>
      <button type="button" className="button" onClick={() => setScenePreview(!scenePreview)}>
        {scenePreview ? "Close 3D preview" : "Preview room settings in 3D"}
      </button>
      {previewRooms?.success && <Exhibition preview rooms={previewRooms.data.filter(visibleRoom)}
        projects={visibleProjects} profile={draft.profile} motion={draft.animations.enabled} />}
      {previewRooms && !previewRooms.success && <p role="status">Correct the room fields to update the 3D preview.</p>}
    </div>}
  </div>;
}
