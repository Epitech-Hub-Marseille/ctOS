import type { Assistant, AssistantMessage } from "@ctos/contract";
import { useEffect, useState, type FormEvent } from "react";
import { MonoLabel } from "@/components/MonoLabel";
import { Panel } from "@/components/Panel";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 2000;

/** Text with an assistant, for where there is no voice. Orders written here run with the rights of the signed-in person. */
export function AssistantPage() {
  const { client } = useFleet();
  const [assistants, setAssistants] = useState<Assistant[] | null>(null);
  const [chosen, setChosen] = useState<string>("");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const assistantId = chosen || assistants?.[0]?.id;

  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));

  useEffect(() => {
    client.listAssistants().then(setAssistants).catch(report);
  }, [client]);

  useEffect(() => {
    if (!assistantId) return;
    // The whole thread each time: it is short, and the server forgets it when it restarts.
    const refresh = () => client.listAssistantMessages(assistantId).then(setMessages).catch(report);
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [client, assistantId]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!assistantId || !text.trim()) return;
    setProblem(null);
    client.writeToAssistant(assistantId, text.trim()).then((sent) => {
      setMessages((current) => [...current, sent]);
      setText("");
    }).catch(report);
  };

  if (!assistants) return <p className="text-muted-foreground">{problem ?? "Loading…"}</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionHeading accent="violet" meta="text">Assistant</SectionHeading>
      {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
      {assistants.length === 0 && <p className="text-muted-foreground">No assistant is set up on this server.</p>}
      {assistants.length > 1 && (
        <div className="flex gap-2">
          {assistants.map((assistant) => (
            <Button key={assistant.id} variant={assistant.id === assistantId ? "default" : "outline"} onClick={() => setChosen(assistant.id)}>
              {assistant.name}
            </Button>
          ))}
        </div>
      )}
      {assistantId && (
        <Panel>
          <div className="space-y-3 p-4">
            {messages.length === 0 && <p className="text-muted-foreground">Nothing written yet.</p>}
            {messages.map((message) => (
              <div key={message.seq} className={cn("max-w-[85%]", message.direction === "to_assistant" && "ml-auto text-right")}>
                <MonoLabel>{message.direction === "to_assistant" ? "You" : assistants.find((assistant) => assistant.id === assistantId)?.name}</MonoLabel>
                <p className="whitespace-pre-wrap">{message.text}</p>
              </div>
            ))}
            <form onSubmit={send} className="flex gap-2">
              <Input value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} placeholder="Write a message" aria-label="Message" />
              <Button type="submit" disabled={!text.trim()}>Send</Button>
            </form>
          </div>
        </Panel>
      )}
    </div>
  );
}
