/** A khata never has more members than this; keeps member reads bounded. */
export const MAX_MEMBERS = 100;
/** Most khatas a user's list shows. */
export const MAX_KHATAS = 100;
/** Bounds for reading a khata's ledger in one query. */
export const MAX_KHARCHAS_READ = 5000;
export const MAX_SPLITS_READ = 15000;
export const MAX_SETTLEMENTS_READ = 2000;
/** Batch size for background deletes. */
export const DELETE_BATCH = 500;
