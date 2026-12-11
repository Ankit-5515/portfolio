export const mediaTypes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "model/gltf-binary": "glb"
} as const;

export type MediaType = keyof typeof mediaTypes;
export type MediaAsset = {
  name: string;
  url: string;
  type: string;
  originalName: string;
};

export function mediaTypeForName(name: string) {
  const extension = name.split(".").pop()?.toLowerCase();
  return Object.entries(mediaTypes).find(([, value]) => value === extension)?.[0] || "";
}

export function identifyMedia(bytes: Buffer): MediaType | null {
  if (bytes.length < 12) return null;
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (bytes.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  if (bytes.toString("ascii", 0, 4) === "glTF") return "model/gltf-binary";
  if (bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "video/webm";
  if (bytes.toString("ascii", 4, 8) === "ftyp") {
    const boxLength = Math.min(bytes.readUInt32BE(0), bytes.length, 128);
    const brands = bytes.toString("ascii", 8, boxLength);
    if (brands.includes("avif") || brands.includes("avis")) return "image/avif";
    if (/^(isom|iso[2-9]|mp4[12]|avc1|M4V )/.test(brands)) return "video/mp4";
  }
  return null;
}
