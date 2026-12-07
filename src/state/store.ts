import { createStore } from "jotai";

/** The single Jotai store of the app; also used by non-React code such as the save manager. */
export const appStore = createStore();
