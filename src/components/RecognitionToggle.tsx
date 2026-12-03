import { ScanFace } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  isOn: boolean;
  isEnabled: boolean;
  onChange: (mode: "on" | "off") => void;
}

/** Switches the recognition view: the robot screen and this video show who the enrolled people are. */
export function RecognitionToggle({ isOn, isEnabled, onChange }: Props) {
  return (
    <Button type="button" size="sm" variant={isOn ? "default" : "secondary"} aria-pressed={isOn} disabled={!isEnabled}
      onClick={() => onChange(isOn ? "off" : "on")}>
      <ScanFace /> {isOn ? "Stop recognition" : "Recognise faces"}
    </Button>
  );
}
