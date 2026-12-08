import { ApiError } from "@/lib/api/errors";
import { UPLOAD_RULES, uploadFile } from "@/lib/media/upload";

/**
 * Deliverable files: photos and MP4 videos, uploaded with a signed URL and confirmed
 * (/api/v1/media/upload-url/ then /confirm/), as the app's media uploader does.
 */

export type DeliverableFileKind = "photo" | "video";

export const ACCEPT: Record<DeliverableFileKind, string> = {
  photo: UPLOAD_RULES.photo.types.join(","),
  video: UPLOAD_RULES.video.types.join(","),
};

/** Photo or video, from the file's type; null when it's neither kind we take. */
export function fileKind(file: File): DeliverableFileKind | null {
  if ((UPLOAD_RULES.photo.types as readonly string[]).includes(file.type)) return "photo";
  if ((UPLOAD_RULES.video.types as readonly string[]).includes(file.type)) return "video";
  return null;
}

/** Why this file can't be handed in, or null when it can. */
export function deliverableFileProblem(file: File): string | null {
  const kind = fileKind(file);
  if (!kind) return `${file.name}: use a JPEG, PNG or WebP photo, or an MP4 video.`;
  if (file.size === 0) return `${file.name} is empty.`;
  const max = UPLOAD_RULES[kind].maxBytes;
  if (file.size > max) {
    return `${file.name} is over ${max / (1024 * 1024)} MB. Use a smaller ${kind}.`;
  }
  return null;
}

/** Uploads one photo or video; returns its confirmed media id. */
export async function uploadDeliverableFile(file: File): Promise<string> {
  const problem = deliverableFileProblem(file);
  if (problem) throw new ApiError({ status: 400, code: "invalid_file", message: problem });
  const { mediaId } = await uploadFile(file, fileKind(file)!);
  return mediaId;
}
