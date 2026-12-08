import type { Person } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { shouldAskAboutCameras } from "./cameraConsent";

const enrolled = { status: "enrolled", hasServerFace: true } as Person;

describe("shouldAskAboutCameras", () => {
  it("asks_an_enrolled_person_who_never_answered", () => {
    expect(shouldAskAboutCameras(enrolled)).toBe(true);
  });

  it("does_not_ask_again_after_either_answer", () => {
    expect(shouldAskAboutCameras({ ...enrolled, coversCameras: true })).toBe(false);
    expect(shouldAskAboutCameras({ ...enrolled, coversCameras: false })).toBe(false);
  });

  it("does_not_ask_who_has_no_face_on_the_server", () => {
    expect(shouldAskAboutCameras({ ...enrolled, hasServerFace: false })).toBe(false);
    expect(shouldAskAboutCameras({ ...enrolled, status: "profile" })).toBe(false);
    expect(shouldAskAboutCameras(null)).toBe(false);
  });
});
