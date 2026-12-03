import { Check, Circle, Loader, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EnrolmentStep } from "@/lib/enrolment";
import { MonoLabel } from "./MonoLabel";
import { Panel } from "./Panel";

const MARKS: Record<EnrolmentStep["state"], { icon: typeof Check; style: string; spoken: string }> = {
  done: { icon: Check, style: "text-success", spoken: "done" },
  now: { icon: Loader, style: "text-warning", spoken: "in progress" },
  failed: { icon: X, style: "text-destructive", spoken: "failed" },
  later: { icon: Circle, style: "text-muted-foreground", spoken: "not started" },
};

/** Follows one enrolment request until the robot answers. */
export function EnrolmentTracker({ name, steps, onClose }: { name: string; steps: EnrolmentStep[]; onClose: () => void }) {
  return (
    <Panel className="mb-4 max-w-3xl px-5">
      <div className="flex items-center justify-between gap-3">
        <MonoLabel brackets>Enrolment of {name}</MonoLabel>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>Close</Button>
      </div>
      <ol className="space-y-3" aria-live="polite">
        {steps.map((step, index) => {
          const { icon: Icon, style, spoken } = MARKS[step.state];
          return (
            <li key={step.title} className="flex gap-3">
              <Icon className={`mt-0.5 size-4 shrink-0 ${style}`} aria-label={spoken} />
              <div>
                <p className={step.state === "later" ? "text-sm text-muted-foreground" : "text-sm font-semibold"}>{index + 1}. {step.title}</p>
                {step.detail && <p className={step.state === "failed" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{step.detail}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
