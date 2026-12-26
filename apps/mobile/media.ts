import { getDocumentAsync } from "expo-document-picker";
import { launchImageLibraryAsync } from "expo-image-picker";
import { exifDate, type Media, type MediaKind } from "./store";
export function makeMedia(
  kind: MediaKind,
  source: string,
  filename: string,
  stamp: string | null,
  caption: string | null = null,
): Media {
  const suffix =
    kind === "photo"
      ? "jpg"
      : kind === "voice"
        ? "m4a"
        : filename.split(".").pop()?.toLowerCase();
  const name =
    Date.now() + "-" + Math.random().toString(36).slice(2) + "." + suffix;
  return { kind, source, name, stamp, caption };
}
export async function chooseMedia(fromFiles: boolean) {
  if (fromFiles) {
    const result = await getDocumentAsync({
      type: ["image/*", "video/*", "audio/*"],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return [];
    return result.assets.map((asset) => {
      const kind = asset.mimeType?.startsWith("image/")
        ? "photo"
        : asset.mimeType?.startsWith("video/")
          ? "video"
          : "audio";
      return makeMedia(
        kind,
        asset.uri,
        asset.name,
        null,
        kind === "audio" ? asset.name.replace(/\.[^.]+$/, "") : null,
      );
    });
  }
  const result = await launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit: 12,
    exif: true,
    videoExportPreset: 0,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) =>
    makeMedia(
      asset.type === "video" ? "video" : "photo",
      asset.uri,
      asset.uri.includes(".") ? asset.uri : asset.fileName || "clip.mp4",
      exifDate(asset.exif?.DateTimeOriginal),
    ),
  );
}
