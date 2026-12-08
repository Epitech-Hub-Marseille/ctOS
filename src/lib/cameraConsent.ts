import type { Person } from "@ctos/contract";

/** What a person agrees to, the same words wherever the console asks. */
export const CAMERA_CONSENT_TEXT =
  "Fixed cameras connected to this ctOS server would recognise you too. Your name and profile are then shown to "
  + "operators, administrators and AI agents allowed to see your profile. The camera pictures are not kept. "
  + "You do not have to accept, and you can change your answer on your profile page at any time.";

/** Cameras recognise with the face signatures of the server, so without one there is nothing to agree to. */
export const canBeRecognisedByCameras = (profile: Person): boolean => profile.status === "enrolled" && profile.hasServerFace === true;

/** Ask at sign-in only who has never answered. A "no" is remembered. */
export const shouldAskAboutCameras = (profile: Person | null): boolean =>
  profile !== null && canBeRecognisedByCameras(profile) && profile.coversCameras === undefined;
