import type { AnnouncementKind } from "@ctos/contract";
import { Megaphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ANNOUNCEMENT_KINDS, announcementFor, MAX_SUBJECT_LENGTH, reachedText, type Reach } from "@/lib/announcement";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

interface Props {
  deviceId: string;
  isOnline: boolean;
}

/** Has robots say aloud that something else was overridden, for example a door. It controls nothing. */
export function AnnouncementPanel({ deviceId, isOnline }: Props) {
  const { client } = useFleet();
  const [kind, setKind] = useState<AnnouncementKind>("door_override");
  const [subject, setSubject] = useState("");
  const [reach, setReach] = useState<Reach>("this");
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isSending, setIsSending] = useState(false);

  const announce = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setIsSending(true);
    client.announce(announcementFor(kind, subject, reach, deviceId))
      .then(({ devices }) => setMessage({ text: reachedText(devices), isError: devices === 0 }))
      .catch((error: unknown) => setMessage({ text: error instanceof Error ? error.message : String(error), isError: true }))
      .finally(() => setIsSending(false));
  };

  return (
    <form className="space-y-3" onSubmit={announce}>
      <MonoLabel brackets>Announcement</MonoLabel>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="announcement-kind">What happened</Label>
          <Select value={kind} onValueChange={(value) => setKind(value as AnnouncementKind)}>
            <SelectTrigger id="announcement-kind" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{ANNOUNCEMENT_KINDS.map((entry) => <SelectItem key={entry.kind} value={entry.kind}>{entry.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="announcement-subject">Concerning (optional)</Label>
          <Input id="announcement-subject" value={subject} maxLength={MAX_SUBJECT_LENGTH} placeholder="Server room door"
            onChange={(event) => setSubject(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="announcement-reach">Say it on</Label>
          <Select value={reach} onValueChange={(value) => setReach(value as Reach)}>
            <SelectTrigger id="announcement-reach" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="this">This robot</SelectItem>
              <SelectItem value="all">All connected robots</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" disabled={isSending || (reach === "this" && !isOnline)}><Megaphone /> Announce</Button>
      {message && <p className={message.isError ? "text-sm text-destructive" : "text-sm"} role="status">{message.text}</p>}
      <p className="text-xs text-muted-foreground">Only the announcement is made, no door or other system is operated. Your name is read out. The same announcement is not repeated within 20 seconds.</p>
    </form>
  );
}
