import type { CampusMap, MapPlace } from "@ctos/contract";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CampusRobot } from "@/api/client";
import { CampusMapView } from "@/components/CampusMapView";
import { LabelledSelect } from "@/components/LabelledSelect";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DOOR_EXPLANATION, describeMission, describePose, doorTone, isMissionRunning } from "@/lib/campusView";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 1000;

/** The digital twin of the building: where the robots are, where to send them, which doors they may pass (decision 0025). */
export function CampusPage() {
  const { client, user, devices } = useFleet();
  const [map, setMap] = useState<CampusMap | null>(null);
  const [robots, setRobots] = useState<CampusRobot[]>([]);
  const [levelId, setLevelId] = useState<string>();
  const [robotId, setRobotId] = useState<string>();
  const [placeId, setPlaceId] = useState<string>();
  const [doorId, setDoorId] = useState<string>();
  const [isLocating, setIsLocating] = useState(false);
  const [showGraph, setShowGraph] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canNavigate = user.role !== "viewer";
  const fail = (cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause));

  useEffect(() => {
    client.getCampusMap().then((loaded) => { setMap(loaded); setLevelId((current) => current ?? loaded.levels[0]?.id); }).catch(fail);
  }, [client]);

  const refresh = useCallback(() => client.listCampusRobots().then(setRobots).catch(() => undefined), [client]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const buddies = useMemo(() => devices.filter((device) => device.status === "online" && device.protocol === "buddy.v1"), [devices]);
  useEffect(() => setRobotId((current) => current ?? buddies[0]?.id), [buddies]);

  if (!map) return <div>{error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : <p className="text-muted-foreground">Loading the map…</p>}</div>;

  const level = map.levels.find((candidate) => candidate.id === levelId) ?? map.levels[0]!;
  const place: MapPlace | undefined = map.places.find((candidate) => candidate.id === placeId);
  const door = map.doors.find((candidate) => candidate.id === doorId);
  const robot = robots.find((candidate) => candidate.deviceId === robotId);
  const mission = robot?.mission;
  const act = (work: Promise<unknown>, done: string) => {
    setError(null);
    setNotice(null);
    work.then(() => { setNotice(done); return refresh(); }).catch(fail);
  };

  return (
    <div className="space-y-4">
      <SectionHeading accent="primary" meta={`${map.name}${map.verified ? "" : ", read off the plans"}`}>Campus map</SectionHeading>
      {!map.verified && (
        <Alert><AlertDescription>
          This map was drawn from the architect's plans and has not been checked in the building. Positions are good to about a metre.
          Walk a robot to a known place and use "Robot stands here" to correct it.
        </AlertDescription></Alert>
      )}
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}

      <div className="flex flex-wrap items-center gap-2">
        {map.levels.slice().sort((a, b) => a.order - b.order).map((candidate) => (
          <Button key={candidate.id} size="sm" variant={candidate.id === level.id ? "default" : "outline"} onClick={() => setLevelId(candidate.id)}>{candidate.name}</Button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={showGraph} onChange={(event) => setShowGraph(event.target.checked)} /> Show ways</label>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <CampusMapView
          map={map}
          level={level}
          robots={robots}
          selectedPlaceId={placeId}
          selectedDoorId={doorId}
          showGraph={showGraph}
          onPlace={(picked) => { setPlaceId(picked.id); setDoorId(undefined); }}
          onDoor={(picked) => { setDoorId(picked); setPlaceId(undefined); }}
          onPoint={isLocating && robotId ? (point) => {
            setIsLocating(false);
            act(client.locateRobot(robotId, { levelId: level.id, ...point, headingDeg: robot?.pose.headingDeg ?? 0 }), "The robot was told where it stands");
          } : undefined}
        />

        <aside className="space-y-4 text-sm">
          <section className="space-y-2 border bg-card p-3">
            <h3 className="font-semibold">Robot</h3>
            <LabelledSelect label="Robot" value={robotId} options={buddies.map((buddy) => [buddy.id, buddy.name])} onChange={setRobotId} />
            {robotId && (robot
              ? <p>{describePose(robot.pose, map)}<br />{describeMission(mission)}</p>
              : <p className="text-muted-foreground">It does not know where it is. Click "Robot stands here" and then its place on the plan, or put it on its station.</p>)}
            {canNavigate && robotId && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={isLocating ? "default" : "outline"} onClick={() => setIsLocating((now) => !now)}>
                  {isLocating ? "Click its place on the plan…" : "Robot stands here"}
                </Button>
                {isMissionRunning(mission) && <Button size="sm" variant="destructive" onClick={() => act(client.cancelMission(robotId), "Mission cancelled")}>Cancel mission</Button>}
              </div>
            )}
            {canNavigate && robotId && mission?.status === "waiting_lift" && mission.route && (
              <LiftHelp map={map} mission={mission} onArrived={(arrived) => act(client.confirmLift(robotId, arrived), "The mission goes on")} />
            )}
          </section>

          {place && (
            <section className="space-y-2 border bg-card p-3">
              <h3 className="font-semibold">{place.name}</h3>
              <p className="text-muted-foreground">{place.kind}{place.areaM2 ? `, ${place.areaM2} m²` : ""}{place.approximate ? ", outline approximate" : ""}</p>
              {canNavigate && robotId && (
                <Button size="sm" disabled={!robot || isMissionRunning(mission)} onClick={() => act(client.sendRobotTo(robotId, place.id), `Sent to ${place.name}`)}>
                  Send the robot here
                </Button>
              )}
            </section>
          )}

          {door && (
            <section className="space-y-2 border bg-card p-3">
              <h3 className="font-semibold">{door.name}</h3>
              <p className="text-muted-foreground">{DOOR_EXPLANATION[doorTone(door)]}</p>
              {user.role === "admin" && door.kind === "keycard" && (
                <Button size="sm" variant={door.autonomous ? "outline" : "default"}
                  onClick={() => client.setDoorAutonomous(door.id, !door.autonomous).then(setMap).catch(fail)}>
                  {door.autonomous ? "Stop letting the robot open it" : "Let the robot have it opened"}
                </Button>
              )}
              {door.autonomous && <p className="text-muted-foreground">Opens under the clearance of whoever sends the robot, and is locked again behind it. See Access, Doors.</p>}
            </section>
          )}

          <section className="space-y-1 border bg-card p-3">
            <h3 className="font-semibold">Doors</h3>
            {(Object.keys(DOOR_EXPLANATION) as Array<keyof typeof DOOR_EXPLANATION>).map((tone) => (
              <p key={tone} className="text-muted-foreground">{DOOR_EXPLANATION[tone]}</p>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}

/** At a lift the robot cannot press the button: a person takes it and says where it got out. */
function LiftHelp({ map, mission, onArrived }: { map: CampusMap; mission: NonNullable<CampusRobot["mission"]>; onArrived: (levelId: string) => void }) {
  const step = mission.route?.steps[mission.stepIndex ?? 0];
  if (step?.kind !== "lift") return null;
  const target = map.levels.find((candidate) => candidate.id === step.toLevelId);
  return (
    <div className="space-y-2 border-l-2 border-warning pl-3">
      <p>It is waiting for somebody to take it in {step.name} to {target?.name}.</p>
      <Button size="sm" onClick={() => onArrived(step.toLevelId)}>It is out on {target?.name}</Button>
    </div>
  );
}
