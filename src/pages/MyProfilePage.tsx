import type { MyProfile, Person } from "@ctos/contract";
import { Eye, EyeOff, ImagePlus, ScanFace, Trash2, UserRound } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";
import { SecurityKeySection } from "@/components/SecurityKeySection";
import { MaintenanceCodeSection } from "@/components/MaintenanceCodeSection";
import { MonoLabel } from "@/components/MonoLabel";
import { Panel } from "@/components/Panel";
import { ProfileFacts } from "@/components/ProfileFacts";
import { RequestLine } from "@/components/RequestLine";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CAMERA_CONSENT_TEXT, canBeRecognisedByCameras } from "@/lib/cameraConsent";
import { displayPhotoFromFile } from "@/lib/displayPhoto";
import { pictureOf } from "@/lib/personPicture";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 10_000;

/** What ctZNOS holds about the signed-in person, and what they can ask for. Only admins edit it. */
export function MyProfilePage() {
  const { client, user } = useFleet();
  const [mine, setMine] = useState<MyProfile | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));
  const refresh = useCallback(() => client.getMyProfile().then(setMine).catch(report), [client]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const run = (work: () => Promise<unknown>) => {
    setProblem(null);
    work().then(refresh).catch(report);
  };

  if (!mine) return <p className="text-muted-foreground">{problem ?? "Loading…"}</p>;
  const { profile, requests } = mine;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
      <section>
        <SectionHeading accent="violet" meta="ctZNOS">My profile</SectionHeading>
        {!profile ? (
          <p className="text-muted-foreground">
            {user.email
              ? `No ctZNOS profile has the address ${user.email}. Nothing is listed about you there.`
              : "Your account has no email address, so no ctZNOS profile can be tied to it."}
          </p>
        ) : (
          <OwnProfile profile={profile} />
        )}
      </section>

      {profile && (
        <section>
          <SectionHeading accent="violet">Display picture</SectionHeading>
          <p className="mb-4 text-sm text-muted-foreground">
            The picture shown beside your name, and on your card once you allow robots to show it. Until you choose one,
            the picture taken when you accepted face recognition is used. Choosing one does not change your face.
          </p>
          <DisplayPhotoButtons hasPhoto={Boolean(profile.displayPhoto)} run={run} />
        </section>
      )}

      {profile?.status === "enrolled" && (
        <section>
          <SectionHeading accent="violet">On robots</SectionHeading>
          <p className="mb-4 text-sm text-muted-foreground">
            {profile.showsCardOnRobots
              ? "Robots that know your face show your card when they recognise you."
              : "Robots that know your face show your name and role, and your card if you accepted it there."}
          </p>
          {profile.showsCardOnRobots ? (
            <Button variant="outline" onClick={() => run(() => client.showMyCardOnRobots(false))}>
              <EyeOff /> Stop allowing my card
            </Button>
          ) : (
            <Button onClick={() => setConfirmation({ tone: "amber", title: "Show my card on robots", confirmLabel: "Show it",
              description: "Anyone near a robot that recognises you can then read your name, role, job title, departments and clearances, and see your display picture. You can turn this off at any time.",
              onConfirm: () => run(() => client.showMyCardOnRobots(true)) })}>
              <Eye /> Allow robots to show my card
            </Button>
          )}
        </section>
      )}

      {profile && canBeRecognisedByCameras(profile) && (
        <section>
          <SectionHeading accent="violet">On cameras</SectionHeading>
          <p className="mb-4 text-sm text-muted-foreground">
            {profile.coversCameras ? "Fixed cameras recognise you." : "Fixed cameras do not recognise you."}
          </p>
          {profile.coversCameras ? (
            <Button variant="outline" onClick={() => run(() => client.allowMyCameraRecognition(false))}>
              <EyeOff /> Stop cameras recognising me
            </Button>
          ) : (
            <Button onClick={() => setConfirmation({ tone: "amber", title: "Recognition by cameras", confirmLabel: "Allow",
              description: CAMERA_CONSENT_TEXT, onConfirm: () => run(() => client.allowMyCameraRecognition(true)) })}>
              <ScanFace /> Allow cameras to recognise me
            </Button>
          )}
        </section>
      )}

      {profile && (
        <section>
          <SectionHeading accent="hot">What you can ask</SectionHeading>
          <p className="mb-4 text-sm text-muted-foreground">An administrator keeps your profile up to date and answers your requests. Face recognition is only activated once you accept it yourself on a robot or qualified station.</p>
          <div className="flex flex-wrap gap-3">
            {profile.status !== "enrolled" && (
              <Button disabled={isWaiting(mine, "recognition")} onClick={() => run(() => client.askAboutMyProfile("recognition"))}>
                <ScanFace /> {isWaiting(mine, "recognition") ? "Recognition requested" : "Request face recognition"}
              </Button>
            )}
            {profile.status !== "profile" && (
              <Button variant="outline" onClick={() => setConfirmation({ tone: "amber", title: "Remove my face", confirmLabel: "Remove it",
                description: "Your photo and face are removed from the server and every robot at once. Your profile stays.", onConfirm: () => run(() => client.removeMyFace()) })}>
                Remove my face now
              </Button>
            )}
            <Button variant="destructive" disabled={isWaiting(mine, "deletion")} onClick={() => setConfirmation({ tone: "red", title: "Delete my profile", confirmLabel: "Send the request",
              description: "An administrator deletes your profile and your face. Your name stays in the record of requests for 12 months. You can take the request back until then.", onConfirm: () => run(() => client.askAboutMyProfile("deletion")) })}>
              <Trash2 /> {isWaiting(mine, "deletion") ? "Deletion requested" : "Request profile deletion"}
            </Button>
          </div>
        </section>
      )}

      {user.role !== "viewer" && <MaintenanceCodeSection />}
      {user.role === "admin" && <SecurityKeySection />}

      {requests.length > 0 && (
        <section>
          <SectionHeading accent="primary">History</SectionHeading>
          <ul className="space-y-2">
            {requests.map((request) => (
              <RequestLine key={request.id} request={request}>
                {request.status === "open" && <Button size="sm" variant="ghost" onClick={() => run(() => client.cancelMyRequest(request.id))}>Take it back</Button>}
              </RequestLine>
            ))}
          </ul>
        </section>
      )}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}

/** Picks a file and sends it shrunk to a small square, or removes the picture. */
function DisplayPhotoButtons({ hasPhoto, run }: { hasPhoto: boolean; run: (action: () => Promise<unknown>) => Promise<void> | void }) {
  const { client } = useFleet();
  const fileInput = useRef<HTMLInputElement>(null);
  const choose = (file: File | undefined) => {
    if (!file) return;
    void run(async () => client.setMyDisplayPhoto(await displayPhotoFromFile(file)));
    if (fileInput.current) fileInput.current.value = ""; // so choosing the same file again still counts
  };
  return (
    <div className="flex flex-wrap gap-3">
      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(event) => choose(event.target.files?.[0])} />
      <Button onClick={() => fileInput.current?.click()}><ImagePlus /> {hasPhoto ? "Change my picture" : "Choose a picture"}</Button>
      {hasPhoto && <Button variant="outline" onClick={() => run(() => client.removeMyDisplayPhoto())}><Trash2 /> Remove my picture</Button>}
    </div>
  );
}

const isWaiting = (mine: MyProfile, kind: "recognition" | "deletion") => mine.requests.some((r) => r.kind === kind && r.status === "open");

function OwnProfile({ profile }: { profile: Person }) {
  return (
    <Panel className="px-5">
      <div className="flex gap-4">
        {pictureOf(profile)
          ? <img src={`data:image/jpeg;base64,${pictureOf(profile)}`} alt="Your display picture" className="size-28 shrink-0 border object-cover" />
          : <span className="grid size-28 shrink-0 place-items-center border text-muted-foreground"><UserRound className="size-12" aria-hidden /></span>}
        <div className="min-w-0">
          <p className="text-2xl font-semibold break-words">{profile.name}</p>
          {profile.title && <p className="text-muted-foreground">{profile.title}</p>}
          <MonoLabel>
            {profile.status === "enrolled" ? `Face recognition active until ${new Date(profile.expiresAt!).toLocaleDateString()}`
              : profile.status === "pending" ? "Waiting for your answer on the device" : "No face stored"}
          </MonoLabel>
        </div>
      </div>
      <ProfileFacts person={profile} />
    </Panel>
  );
}
