import { ActivityCard } from "@/components/ActivityCard";
import { SectionHeading } from "@/components/SectionHeading";
import { useFleet } from "@/state/FleetProvider";


export function ActivityPage() {
  const { activity } = useFleet();
  return (
    <div className="space-y-4">
      <SectionHeading accent="hot" meta={`${activity.length} entries`}>Activity</SectionHeading>
      {activity.length === 0 && <p className="text-muted-foreground">Nothing yet. Command updates and errors show up here while this tab is open.</p>}
      {activity.map((entry) => <ActivityCard key={entry.id} entry={entry} />)}
    </div>
  );
}
