export type EnrolmentOutcome = "accepted" | "declined" | "failed";

/** How a robot answered an enrolment request. */
export interface EnrolmentResult {
  outcome: EnrolmentOutcome;
  message?: string;
  /** Milliseconds since 1970, to tell it apart from the answer to an earlier request. */
  receivedAt: number;
}

export interface EnrolmentStep {
  state: "done" | "now" | "failed" | "later";
  title: string;
  /** What to do, or what happened. */
  detail?: string;
}

/** The steps of one request, as shown to the admin who sent it. */
export function enrolmentSteps(name: string, robot: string, result?: EnrolmentResult): EnrolmentStep[] {
  const sent: EnrolmentStep = { state: "done", title: `Request sent to ${robot}` };
  const atRobot = "At the robot";
  const finished = "Enrolled";
  if (!result) {
    return [
      sent,
      { state: "now", title: atRobot, detail: `${name} reads the screen of ${robot}, presses Accept, then follows its instructions while it takes several pictures, some with the head slightly turned. Turn the neck from the control page if their face is cut off.` },
      { state: "later", title: finished },
    ];
  }
  if (result.outcome === "accepted") {
    return [sent, { state: "done", title: atRobot }, { state: "done", title: finished, detail: `${robot} can now recognise ${name}.` }];
  }
  const reason = result.outcome === "declined" ? `${name} pressed Decline.` : result.message ?? "The robot gave no reason.";
  return [sent, { state: "failed", title: atRobot, detail: `${reason.replace(/\.$/, "")}. No face was saved.` }, { state: "later", title: finished }];
}
