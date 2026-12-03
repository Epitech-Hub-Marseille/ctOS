import { describe, expect, it } from "vitest";
import { fitWithin, isSentAsAnimation, toDataUrl } from "./screenImage";

describe("fitWithin", () => {
  it("scales_a_large_picture_down_and_keeps_its_shape", () => {
    expect(fitWithin(4000, 3000, 800)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(600, 1200, 800)).toEqual({ width: 400, height: 800 });
  });
  it("leaves_a_small_picture_alone", () => {
    expect(fitWithin(320, 200, 800)).toEqual({ width: 320, height: 200 });
  });
});

describe("animations", () => {
  const animated = { maxImageBytes: 1000, maxAnimationBytes: 2000 };

  it("sends_a_gif_unchanged_to_a_screen_that_plays_it", () => {
    expect(isSentAsAnimation({ type: "image/gif" }, animated)).toBe(true);
    expect(isSentAsAnimation({ type: "image/gif" }, { maxImageBytes: 1000 })).toBe(false);
    expect(isSentAsAnimation({ type: "image/png" }, animated)).toBe(false);
  });
  it("previews_each_kind_as_what_it_is", () => {
    expect(toDataUrl("R0lGODlhAQAB")).toBe("data:image/gif;base64,R0lGODlhAQAB");
    expect(toDataUrl("/9j/4AAQ")).toBe("data:image/jpeg;base64,/9j/4AAQ");
  });
});
