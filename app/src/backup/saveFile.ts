import { isIos } from "../pwa/offers";

/** Hands the learner a file. False when they closed the share sheet without keeping it. */
export type SaveFile = (name: string, text: string) => Promise<boolean>;

export const saveFile: SaveFile = async (name, text) => {
  const file = new File([text], name, { type: "application/json" });
  const ios = isIos({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone: false,
  });
  // A home-screen app on iOS has no downloads; the share sheet has Save to Files.
  if (ios && "canShare" in navigator && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      throw error;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The download starts after the click returns.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
  return true;
};
