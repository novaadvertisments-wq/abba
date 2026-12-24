// The file a business attaches in a form: it becomes the "what to post" file AND the preview Novas see first.
import { saveBrief } from "./dealFiles";
import { PreviewTarget, previewFromDealFile } from "./previews";

export async function attachFile(
  userId: string, target: PreviewTarget, file: { path: string; kind: "image" | "video"; name: string }, caption = "",
): Promise<{ ok: true } | { ok: false; message: string }> {
  const b = await saveBrief(target, { caption, tags: "", link: "", file_path: file.path, file_kind: file.kind, file_name: file.name });
  if (!b.ok) return b;
  await previewFromDealFile(userId, target, file); // best effort
  return { ok: true };
}
