import { recycleBinService } from "@/modules/recycle-bin/services/recycle-bin-service";

export const recycleBinController = {
  async loadTrashed() {
    return recycleBinService.listAll();
  },

  async restore(item) {
    return recycleBinService.restoreItem(item);
  },

  async deleteForever(item) {
    return recycleBinService.deletePermanently(item);
  },

  async emptyAll(items) {
    return recycleBinService.emptyAll(items);
  },
};
