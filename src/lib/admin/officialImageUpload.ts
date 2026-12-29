import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import { isAdminImagePrefix } from "@/lib/media/adminImages";
import {
  OfficialImageCommitError,
  assertOfficialImageKey,
} from "@/utils/officialImportHelpers";

export async function uploadOfficialImage(
  file: File,
  path: string,
): Promise<string> {
  const prefix = path.slice(0, path.lastIndexOf("/"));
  if (!isAdminImagePrefix(prefix))
    throw new OfficialImageCommitError(file.name);
  try {
    return assertOfficialImageKey(await uploadAdminImage(file, prefix));
  } catch (error) {
    console.error(`Official image commit failed [${file.name}]`, error);
    throw new OfficialImageCommitError(file.name);
  }
}

export async function discardOfficialImages(paths: string[]): Promise<void> {
  await deleteAdminImages(paths);
}
