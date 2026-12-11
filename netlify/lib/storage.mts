import { getDeployStore, getStore } from "@netlify/blobs";

/**
 * Stockage des fichiers de documents (Netlify Blobs).
 *
 * En production, les fichiers vivent dans le magasin du site. Sur un déploiement
 * de prévisualisation, la base de données est une COPIE de la production : on y
 * lit donc les fichiers de production, mais on écrit et on supprime uniquement
 * dans le magasin propre au déploiement. Supprimer un document depuis une
 * prévisualisation ne peut ainsi jamais effacer un fichier de production.
 */
const STORE = "documents";

const isProduction = () => Netlify.context?.deploy?.context === "production";

const siteStore = () => getStore(STORE);
const writableStore = () => (isProduction() ? siteStore() : getDeployStore(STORE));

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_DOCUMENT_TYPES: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WEBP",
  "application/msword": "DOC",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "application/vnd.ms-excel": "XLS",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "text/plain": "TXT",
};

export const putDocumentFile = async (key: string, data: ArrayBuffer) => {
  await writableStore().set(key, data);
};

export const readDocumentFile = async (key: string): Promise<ArrayBuffer | null> => {
  if (!isProduction()) {
    const local = await getDeployStore(STORE).get(key, { type: "arrayBuffer" }).catch(() => null);
    if (local) return local;
  }
  return siteStore().get(key, { type: "arrayBuffer" });
};

export const deleteDocumentFile = async (key: string) => {
  await writableStore().delete(key).catch((error) => console.error("Suppression du fichier impossible:", error));
};
