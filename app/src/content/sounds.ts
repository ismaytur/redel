import file from "../../../content/sounds.json";
import { SoundsFile } from "./schema";

/** The Sounds page's words, bundled with the app so the page needs no connection. */
export const sounds = SoundsFile.parse(file);
