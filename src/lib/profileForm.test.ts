import { describe, expect, it } from "vitest";
import { draftOf, toList, toRequest } from "./profileForm";

describe("profile form", () => {
  it("splits_a_line_into_names_without_blanks_or_repeats", () => {
    expect(toList(" Hub, , Labs ,Hub")).toEqual(["Hub", "Labs"]);
  });
  it("drops_half_filled_detail_lines_and_an_empty_title", () => {
    const request = toRequest({ ...draftOf(), name: " Ada ", email: "ada@x.org", details: [{ label: "Badge", value: "" }, { label: "Room", value: "12" }] });
    expect(request).toMatchObject({ name: "Ada", title: undefined, details: [{ label: "Room", value: "12" }] });
  });
});
