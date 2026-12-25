import type { ScreenDevice } from "@/data/projectCatalog";

/** The id of a device tab, so its panel can name it (aria-labelledby). */
export const deviceTabId = (panelId: string, device: ScreenDevice) => `${panelId}-tab-${device}`;
