// Day 42: a small preview picture on every opportunity, visible to Novas BEFORE they agree.
// For a video it is a picture taken from the video; the video itself is never uploaded here.
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as VideoThumbnails from "expo-video-thumbnails";

import { supabase } from "./supabase";

const MAX_CLIP_SECONDS = 6; // we ask for 5; a little slack for phones that trim loosely
const MAX_CLIP_BYTES = 9 * 1024 * 1024;

export type PreviewTarget = { offerId?: string; groupId?: string; bundleId?: string; ambassadorId?: string };
export type Preview = { path: string; kind: "image" | "video" | "clip"; mine: boolean };
type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

const args = (t: PreviewTarget) => ({
  p_offer: t.offerId ?? null, p_group: t.groupId ?? null, p_bundle: t.bundleId ?? null, p_ambassador: t.ambassadorId ?? null,
});

export async function loadPreview(t: PreviewTarget): Promise<Preview | null> {
  try {
    const { data, error } = await supabase.rpc("get_deal_preview", args(t));
    if (error) return null;
    const row = Array.isArray(data) ? data[0] : data;
    return row ?? null;
  } catch {
    return null;
  }
}

export async function previewUrl(path: string): Promise<string> {
  try {
    const { data } = await supabase.storage.from("deal-previews").createSignedUrl(path, 300);
    return data?.signedUrl ?? "";
  } catch {
    return "";
  }
}

// The business picks a photo or video; we make a small picture (about 480 wide) and upload only that.
export async function choosePreview(userId: string, t: PreviewTarget): Promise<{ ok: true; saved: boolean; note?: string } | Failure> {
  try {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 1 });
    if (picked.canceled || !picked.assets?.[0]) return { ok: true, saved: false };
    const asset = picked.assets[0];
    const isVideo = asset.type === "video";
    let note = "";
    // A short video (5 seconds or less, and small) plays as a muted clip. Anything longer becomes a picture from the video.
    if (isVideo && (asset.duration ?? 0) > 0 && (asset.duration ?? 0) / 1000 <= MAX_CLIP_SECONDS) {
      const clipBuffer = await (await fetch(asset.uri)).arrayBuffer();
      if (clipBuffer.byteLength <= MAX_CLIP_BYTES) {
        const mov = /\.mov$/i.test(asset.uri);
        const clipPath = `${userId}/${Date.now()}.${mov ? "mov" : "mp4"}`;
        const upClip = await supabase.storage.from("deal-previews").upload(clipPath, clipBuffer, { contentType: mov ? "video/quicktime" : "video/mp4" });
        if (upClip.error) return FAIL;
        return await finish(t, clipPath, "clip");
      }
      note = "That clip is too big to play as a preview, so we used a picture from it.";
    } else if (isVideo) {
      note = "To show a playing preview, choose a clip of 5 seconds or less (trim it first). For now we used a picture from your video.";
    }
    let source = asset.uri;
    if (isVideo) {
      const thumb = await VideoThumbnails.getThumbnailAsync(asset.uri, { time: 1000, quality: 0.8 });
      source = thumb.uri;
    }
    const small = await ImageManipulator.manipulateAsync(source, [{ resize: { width: 480 } }], { compress: 0.5, format: ImageManipulator.SaveFormat.JPEG });
    const buffer = await (await fetch(small.uri)).arrayBuffer();
    if (buffer.byteLength > 900 * 1024) return { ok: false, message: "That picture is too big. Choose a different one." };
    const path = `${userId}/${Date.now()}.jpg`;
    const up = await supabase.storage.from("deal-previews").upload(path, buffer, { contentType: "image/jpeg" });
    if (up.error) return FAIL;
    const r = await finish(t, path, isVideo ? "video" : "image");
    return r.ok ? { ...r, note } : r;
  } catch {
    return FAIL;
  }
}

async function finish(t: PreviewTarget, path: string, kind: "image" | "video" | "clip"): Promise<{ ok: true; saved: boolean } | Failure> {
  const old = await loadPreview(t);
  const { error } = await supabase.rpc("save_deal_preview", { ...args(t), p_path: path, p_kind: kind });
  if (error) {
    await supabase.storage.from("deal-previews").remove([path]).catch(() => undefined);
    return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
  }
  if (old?.mine && old.path) await supabase.storage.from("deal-previews").remove([old.path]).catch(() => undefined);
  return { ok: true, saved: true };
}

export async function removePreview(t: PreviewTarget): Promise<{ ok: true } | Failure> {
  try {
    const old = await loadPreview(t);
    const { error } = await supabase.rpc("save_deal_preview", { ...args(t), p_path: "", p_kind: "image" });
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    if (old?.mine && old.path) await supabase.storage.from("deal-previews").remove([old.path]).catch(() => undefined);
    return { ok: true };
  } catch {
    return FAIL;
  }
}

// A photo or flyer the business attached IS the preview: no second step. We shrink it and save it as the preview.
// A video gets a picture taken from it. If anything goes wrong we stay quiet; the business can still add a preview by hand.
export async function previewFromDealFile(userId: string, t: PreviewTarget, file: { path: string; kind: "image" | "video" }): Promise<boolean> {
  try {
    const { data } = await supabase.storage.from("deal-files").createSignedUrl(file.path, 120);
    if (!data?.signedUrl) return false;
    let source = data.signedUrl;
    if (file.kind === "video") {
      const thumb = await VideoThumbnails.getThumbnailAsync(source, { time: 1000, quality: 0.8 });
      source = thumb.uri;
    }
    const small = await ImageManipulator.manipulateAsync(source, [{ resize: { width: 480 } }], { compress: 0.5, format: ImageManipulator.SaveFormat.JPEG });
    const buffer = await (await fetch(small.uri)).arrayBuffer();
    if (buffer.byteLength > 900 * 1024) return false;
    const path = `${userId}/${Date.now()}.jpg`;
    const up = await supabase.storage.from("deal-previews").upload(path, buffer, { contentType: "image/jpeg" });
    if (up.error) return false;
    const r = await finish(t, path, file.kind);
    return r.ok;
  } catch {
    return false;
  }
}
