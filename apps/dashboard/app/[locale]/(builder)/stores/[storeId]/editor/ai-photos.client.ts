import type { AiPhotoHost } from "@workspace/store-editor/lib/ai-photos.lib";
import { sellerMediaAdapter } from "@/components/media/media-adapter.client";
import { placeAiPhoto } from "./server/place-photo.server";

/** The photo card's host for one store, shared by both AI chats: uploads go into the store's media, the way the media library uploads. */
export function sellerPhotoHost(storeId: string): AiPhotoHost {
  const media = sellerMediaAdapter(storeId);
  return {
    upload: async (file) => {
      const paths = await media.createUploadPaths({ shared: false, types: [file.type] });
      const path = paths.success ? paths.data[0] : undefined;
      if (!path) throw new Error("upload not signed");
      await media.uploadFile(path, file);
      return path;
    },
    place: (input) => placeAiPhoto(storeId, input),
  };
}
