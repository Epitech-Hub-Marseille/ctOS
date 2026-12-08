import { ScanFace } from "lucide-react";
import { AlertDialog } from "radix-ui";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CAMERA_CONSENT_TEXT, shouldAskAboutCameras } from "@/lib/cameraConsent";
import { useFleet } from "@/state/FleetProvider";

/**
 * Asks a person who signs in whether fixed cameras may recognise them, when they never said. Closing it
 * with Esc answers nothing, so they are asked again next time. No key accepts: consent takes a click.
 */
export function CameraConsentPrompt() {
  const { client } = useFleet();
  const [isOpen, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    // A failure only means the question waits: the profile page asks it too.
    client.getMyProfile().then((mine) => setOpen(shouldAskAboutCameras(mine.profile))).catch(() => undefined);
  }, [client]);

  const answer = (allow: boolean) => {
    setProblem(null);
    client.allowMyCameraRecognition(allow)
      .then(() => setOpen(false))
      .catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  };

  return (
    <AlertDialog.Root open={isOpen} onOpenChange={setOpen}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(34rem,92vw)] -translate-x-1/2 -translate-y-1/2 border-4 border-violet bg-card shadow-2xl">
          <div className="flex items-center gap-4 bg-violet p-5 text-white">
            <ScanFace className="size-10 shrink-0" aria-hidden />
            <AlertDialog.Title className="font-display text-4xl leading-none uppercase">Recognition by cameras</AlertDialog.Title>
          </div>
          <AlertDialog.Description className="p-5 text-base">{CAMERA_CONSENT_TEXT}</AlertDialog.Description>
          {problem && <p className="px-5 pb-3 text-destructive">{problem}</p>}
          <div className="flex justify-end gap-3 p-5 pt-0">
            <Button size="lg" variant="secondary" onClick={() => answer(false)}>No, robots only</Button>
            <Button size="lg" onClick={() => answer(true)}>Allow cameras</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
