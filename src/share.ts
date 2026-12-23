const gameUrl = "https://hexasep.hardyethan.com/";

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

// Open the share sheet on touch devices. Copy the result everywhere else.
export async function shareResult(puzzleNumber: number, time: string): Promise<ShareOutcome> {
  const text = `I solved Hexasep #${puzzleNumber} in ${time}!`;

  if ("share" in navigator && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ text, url: gameUrl });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Fall back to copying if the share sheet is unavailable.
    }
  }

  try {
    await navigator.clipboard.writeText(`${text}\n${gameUrl}`);
    return "copied";
  } catch {
    return "failed";
  }
}
