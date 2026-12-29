import { useCallback, useRef } from "react";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
import { isAdminImagePrefix } from "@/lib/media/adminImages";
import { getCdnImageUrl } from "@/utils/cdn";

type UseRichTextEditorOptions = {
  /** S3 prefix for inline images (no trailing slash). */
  imagePathPrefix?: string;
  /** Fired after a toolbar image upload succeeds. Does not include library picks. */
  onImageUploaded?: (path: string, file: File) => void;
};

export const useRichTextEditor = (options: UseRichTextEditorOptions = {}) => {
  const imagePathPrefix = options.imagePathPrefix ?? "zivo-gallery/shelfitems";
  const imagePathPrefixRef = useRef(imagePathPrefix);
  imagePathPrefixRef.current = imagePathPrefix;
  const onImageUploadedRef = useRef(options.onImageUploaded);
  onImageUploadedRef.current = options.onImageUploaded;
  /** Keys uploaded during this editor session (including ones later removed from HTML). */
  const sessionUploadedKeysRef = useRef<string[]>([]);

  const getSessionUploadedKeys = useCallback(
    () => [...sessionUploadedKeysRef.current],
    [],
  );

  const clearSessionUploadedKeys = useCallback(() => {
    sessionUploadedKeysRef.current = [];
  }, []);

  /** Upload a toolbar image and return the URL to embed. */
  const uploadImage = useCallback(async (file: File) => {
    const prefix = imagePathPrefixRef.current;
    let path: string;
    if (!isAdminImagePrefix(prefix)) {
      throw new Error("Image uploads use a managed admin prefix");
    }
    path = await uploadAdminImage(file, prefix);
    sessionUploadedKeysRef.current.push(path);
    onImageUploadedRef.current?.(path, file);
    return process.env.NEXT_PUBLIC_MEDIA_BASE_URL ||
      process.env.NODE_ENV === "development"
      ? getCdnImageUrl(path, "Image")
      : path;
  }, []);

  return {
    uploadImage,
    getSessionUploadedKeys,
    clearSessionUploadedKeys,
  };
};
