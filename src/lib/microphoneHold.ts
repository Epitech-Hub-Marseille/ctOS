/** Stops a microphone that was opened. */
type Close = () => void;

/**
 * The microphone behind a push to talk button. Opening takes a moment, more when the browser asks for
 * permission, and the button can be released and pressed again meanwhile. Only the microphone of the
 * press that is still held stays open, every other one is closed as soon as it arrives.
 */
export class MicrophoneHold {
  /** The press being held, null while the button is up. */
  private held: symbol | null = null;
  private close: Close | null = null;

  /** @param open resolves once the microphone records */
  constructor(private readonly open: () => Promise<Close>) {}

  /** Resolves with true when the microphone is open for this press, false when the press is over. */
  async press(): Promise<boolean> {
    if (this.held) return false;
    const press = Symbol("press");
    this.held = press;
    try {
      const close = await this.open();
      if (this.held !== press) {
        close();
        return false;
      }
      this.close = close;
      return true;
    } catch (error) {
      if (this.held !== press) return false; // nobody waits for a press that is over
      this.held = null;
      throw error;
    }
  }

  release(): void {
    this.held = null;
    this.close?.();
    this.close = null;
  }
}
