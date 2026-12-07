import { describe, expect, it } from "vitest";
import { SaveQueue } from "./saveQueue";

type Doc = { version: number; value: number };

describe("SaveQueue", () => {
  it("sends_quick_changes_in_order_each_with_the_version_just_confirmed", async () => {
    const sent: Doc[] = [];
    const queue = new SaveQueue<Doc>({ version: 3, value: 0 }, async (doc) => { sent.push(doc); return { ...doc, version: doc.version + 1 }; }, () => undefined);
    queue.change((doc) => ({ ...doc, value: 1 }));
    queue.change((doc) => ({ ...doc, value: 2 }));
    await queue.settled();
    expect(sent.map((doc) => doc.version)).toEqual([3, 4]);
    expect(sent.at(-1)!.value).toBe(2);
    expect(queue.isIdle).toBe(true);
  });

  it("drops_what_followed_a_refused_save", async () => {
    let calls = 0;
    const failures: unknown[] = [];
    const queue = new SaveQueue<Doc>({ version: 0, value: 0 }, async () => { calls++; throw new Error("stale"); }, (error) => failures.push(error));
    queue.change((doc) => ({ ...doc, value: 1 }));
    queue.change((doc) => ({ ...doc, value: 2 }));
    await queue.settled();
    expect([calls, failures.length]).toEqual([1, 1]);
  });
});
