// Every number the scheduler uses, in one place.

/** Days until the next review, by box. Box 0 is due the same day. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35, 75, 150] as const;

/** The highest box; Good and Easy stop here. */
export const MAX_BOX = INTERVAL_DAYS.length - 1;

/** How many boxes Good and Easy move a sentence up. */
export const STEP = { good: 1, easy: 2 } as const;

/** The lowest box shown in Listen, and the lowest shown in Recall. */
export const LISTEN_FROM_BOX = 2;
export const RECALL_FROM_BOX = 4;

/** Recall asks only for sentences of up to this many words. */
export const RECALL_MAX_WORDS = 7;

/** A sentence answered Again comes back after this many other cards in the session. */
export const AGAIN_GAP = 3;

/** New sentences per day until the learner changes it in Settings, and the range allowed. */
export const DEFAULT_NEW_PER_DAY = 15;
export const MAX_NEW_PER_DAY = 50;
