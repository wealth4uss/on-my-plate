import { useKitchen as useStoredKitchen } from "../../src/hooks/useKitchen";
import type { KitchenNotice } from "../../src/hooks/useKitchen";
import { previewKitchenStorage } from "../../src/lib/kitchenStorage";

/** Preview actions are confined to the preview namespace, including legacy detection. */
export function useKitchen(notify?: (notice: KitchenNotice) => void) {
  return useStoredKitchen(notify, previewKitchenStorage);
}
