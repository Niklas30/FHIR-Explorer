import { toast } from "sonner";
import { logger } from "@/lib/logger";
import type { Locale } from "@/lib/i18n/types";

const saveError: Record<Locale, string> = {
  de: "Dataset konnte nicht gespeichert werden. Prüfe den verfügbaren Browserspeicher.",
  en: "Could not save the dataset. Check the available browser storage.",
  fr: "Impossible d’enregistrer le jeu de données. Vérifiez le stockage disponible dans le navigateur.",
  es: "No se pudo guardar el conjunto de datos. Comprueba el almacenamiento disponible en el navegador.",
  it: "Impossibile salvare il set di dati. Verifica lo spazio disponibile nel browser.",
};

export const writeDatasetChange = <T>(locale: Locale, write: () => T): T | undefined => {
  try {
    return write();
  } catch (error) {
    logger.error("Dataset write failed", { error });
    toast.error(saveError[locale]);
    return undefined;
  }
};
