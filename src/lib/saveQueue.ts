/**
 * Saves a versioned document one change at a time, so that quick edits do not overtake each other.
 * Every save sends the latest content with the version the server last confirmed. When one fails, what
 * was typed after it is dropped too: the caller reloads, and saving it would overwrite blindly.
 */
export class SaveQueue<Doc extends { version: number }> {
  private latest: Doc;
  private confirmed: number;
  private chain: Promise<void> = Promise.resolve();
  private generation = 0;
  private pending = 0;

  constructor(
    initial: Doc,
    private readonly save: (doc: Doc) => Promise<Doc>,
    private readonly onFailure: (error: unknown) => void,
  ) {
    this.latest = initial;
    this.confirmed = initial.version;
  }

  get isIdle(): boolean {
    return this.pending === 0;
  }

  get document(): Doc {
    return this.latest;
  }

  change(update: (doc: Doc) => Doc): Doc {
    this.latest = update(this.latest);
    const generation = this.generation;
    this.pending++;
    this.chain = this.chain.then(async () => {
      try {
        if (generation !== this.generation) return;
        const saved = await this.save({ ...this.latest, version: this.confirmed });
        this.confirmed = saved.version;
      } catch (error) {
        this.generation++;
        this.onFailure(error);
      } finally {
        this.pending--;
      }
    });
    return this.latest;
  }

  /** Resolves once everything changed so far was sent or dropped. */
  settled(): Promise<void> {
    return this.chain;
  }
}
