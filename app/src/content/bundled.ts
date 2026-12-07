import { loaders, outline, patterns, sentences } from "virtual:redel-index";
import { contentSource } from "./source";

/** The content the app ships with. */
export const content = contentSource(patterns, sentences, loaders, outline);
