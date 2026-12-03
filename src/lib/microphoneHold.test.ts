import { describe, expect, it, vi } from "vitest";
import { MicrophoneHold } from "./microphoneHold";

/** A microphone whose openings the test completes one by one. */
function slowMicrophone() {
  const closes: Array<ReturnType<typeof vi.fn>> = [];
  const arrivals: Array<() => void> = [];
  const hold = new MicrophoneHold(() => new Promise((resolve) => {
    const close = vi.fn();
    closes.push(close);
    arrivals.push(() => resolve(close));
  }));
  return { hold, closes, arrive: () => arrivals.forEach((arrive) => arrive()) };
}

describe("MicrophoneHold", () => {
  it("leaves_no_microphone_open_after_a_second_press_before_the_first_one_opened", async () => {
    const { hold, closes, arrive } = slowMicrophone();
    const first = hold.press();
    hold.release();
    const second = hold.press();
    arrive();
    expect(await first).toBe(false);
    expect(await second).toBe(true);
    hold.release();
    expect(closes.map((close) => close.mock.calls.length)).toEqual([1, 1]);
  });
  it("closes_a_microphone_that_opens_after_the_release", async () => {
    const { hold, closes, arrive } = slowMicrophone();
    const press = hold.press();
    hold.release();
    arrive();
    expect(await press).toBe(false);
    expect(closes[0]).toHaveBeenCalledOnce();
  });
  it("can_be_pressed_again_after_a_microphone_that_failed", async () => {
    const hold = new MicrophoneHold(() => Promise.reject(new Error("denied")));
    await expect(hold.press()).rejects.toThrow("denied");
    await expect(hold.press()).rejects.toThrow("denied");
  });
});
