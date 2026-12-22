import { Play } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { ChimeCatalogue, ChimeSlot } from "@/api/client";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { playSpeech } from "@/lib/playSpeech";
import { useFleet } from "@/state/FleetProvider";

const SLOTS: { slot: ChimeSlot; label: string; hint: string }[] = [
  { slot: "normal", label: "Ordinary announcements", hint: "A person opens a door, a camera, a control session." },
  { slot: "critical", label: "Important announcements", hint: "Overrides, security alerts and the lockdown notices of other systems." },
  { slot: "notice", label: "Emergency code being entered", hint: "The warning that an admin opened an emergency procedure and may enter the key." },
  { slot: "emergency", label: "Emergency started", hint: "The declaration of the AI network shutdown or of the lockdown." },
];

/** Which chime opens each kind of announcement on the robots. One choice for the whole server. */
export function ChimeSettingsSection() {
  const { client } = useFleet();
  const [catalogue, setCatalogue] = useState<ChimeCatalogue | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fail = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));

  const refresh = useCallback(() => client.getChimes().then(setCatalogue).catch(fail), [client]);
  useEffect(() => void refresh(), [refresh]);

  const choose = (slot: ChimeSlot, id: string) => {
    setProblem(null);
    client.setChimes({ [slot]: id }).then(refresh).catch(fail);
  };

  // The context is made during the click: a browser keeps one made later silent.
  const preview = (id: string) => {
    const context = new AudioContext();
    client.previewChime(id).then((speech) => (speech.pcm ? playSpeech(context, speech) : void context.close())).catch((error: unknown) => {
      void context.close();
      fail(error);
    });
  };

  return (
    <section>
      <SectionHeading accent="primary" meta="Announcements">Announcement chimes</SectionHeading>
      <p className="mb-4 text-sm text-muted-foreground">
        The chime a robot plays before it speaks. The campus chimes come from the SmartCampus announcements; the old ctOS rasp is still there if you want it.
      </p>
      {problem && <Alert variant="destructive" className="mb-4"><AlertDescription>{problem}</AlertDescription></Alert>}
      {catalogue && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {SLOTS.map(({ slot, label, hint }) => (
            <div key={slot} className="space-y-2 border bg-card p-4">
              <Label>{label}</Label>
              <p className="text-xs text-muted-foreground">{hint}</p>
              <div className="flex items-center gap-2">
                <Select value={catalogue.chosen[slot]} onValueChange={(id) => choose(slot, id)}>
                  <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {catalogue.chimes.map((chime) => <SelectItem key={chime.id} value={chime.id}>{chime.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button size="icon" variant="outline" aria-label={`Listen to the chime for ${label}`} onClick={() => preview(catalogue.chosen[slot])}><Play /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
