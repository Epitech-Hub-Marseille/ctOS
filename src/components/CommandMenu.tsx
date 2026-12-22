import type { ActionSpec, ParamValue } from "@ctos/contract";
import { ArrowLeft, ChevronRight, Search, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { CommandForm } from "@/components/CommandForm";
import { MonoLabel } from "@/components/MonoLabel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { filterEntries, type MenuEntry, type MenuGroup } from "@/lib/commandMenu";
import { cn } from "@/lib/utils";

interface Props {
  groups: MenuGroup[];
  onClose: () => void;
  /** Called for every entry that needs no more input, the menu closes right after. */
  onPick: (entry: MenuEntry) => void;
  /** Called when the form of an order is filled in. A rejection stays in the form. */
  onSubmitForm: (action: ActionSpec, params: Record<string, ParamValue>) => Promise<void>;
}

type Page = { level: "groups" } | { level: "entries"; group: MenuGroup } | { level: "form"; action: ActionSpec; group: MenuGroup | null };

/**
 * Every command and ability of the robot in one place: pick a group, then pick in its scrollable list,
 * or type to search all of them at once. It is a popover on a wide screen and a sheet from the bottom
 * on a tablet or phone, where the rows are taller to be hit with a finger.
 */
export function CommandMenu({ groups, onClose, onPick, onSubmitForm }: Props) {
  const [page, setPage] = useState<Page>({ level: "groups" });
  const [query, setQuery] = useState("");

  const allEntries = groups.flatMap((group) => group.entries);
  const isSearching = query.trim().length > 0;
  const pick = (entry: MenuEntry, group: MenuGroup | null) => {
    if (entry.isDisabled) return;
    if (entry.intent.type === "form") return setPage({ level: "form", action: entry.intent.action, group });
    onPick(entry);
    onClose();
  };
  const back = () => {
    if (page.level === "form" && page.group) setPage({ level: "entries", group: page.group });
    else setPage({ level: "groups" });
    setQuery("");
  };

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0 lg:bg-transparent" />
        <Dialog.Content aria-describedby={undefined}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col border-t-2 border-primary/60 bg-card shadow-2xl outline-none",
            "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-8 data-[state=open]:duration-300",
            "lg:inset-x-auto lg:top-16 lg:right-4 lg:bottom-auto lg:max-h-[75dvh] lg:w-[26rem] lg:border-2",
          )}>
          <header className="flex items-center gap-2 border-b p-3">
            {page.level !== "groups" && (
              <Button size="icon" variant="ghost" aria-label="Back" onClick={back} className="size-11 lg:size-9"><ArrowLeft /></Button>
            )}
            <div className="min-w-0 flex-1">
              <MonoLabel brackets>Commands</MonoLabel>
              <Dialog.Title className="truncate font-display text-2xl leading-none uppercase">{titleOf(page)}</Dialog.Title>
            </div>
            <Button size="icon" variant="ghost" aria-label="Close the menu" onClick={onClose} className="size-11 lg:size-9"><X /></Button>
          </header>

          {page.level !== "form" && (
            <label className="relative border-b">
              <span className="sr-only">Search the commands</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search every command"
                className="h-12 rounded-none border-0 bg-transparent pl-11 focus-visible:ring-0 lg:h-10" />
            </label>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" role="menu">
            {isSearching && page.level !== "form" && <EntryList entries={filterEntries(allEntries, query)} onPick={(entry) => pick(entry, null)} />}
            {!isSearching && page.level === "groups" && (
              <ul>
                {groups.map((group) => (
                  <li key={group.id}>
                    <button type="button" role="menuitem" onClick={() => setPage({ level: "entries", group })}
                      className="flex min-h-14 w-full items-center gap-3 border-b px-4 text-left transition-colors duration-150 hover:bg-accent active:bg-accent lg:min-h-12">
                      <span className="flex-1 text-base">{group.label}</span>
                      <MonoLabel>{group.entries.length}</MonoLabel>
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!isSearching && page.level === "entries" && <EntryList entries={page.group.entries} onPick={(entry) => pick(entry, page.group)} />}
            {page.level === "form" && (
              <div className="p-4">
                <CommandForm action={page.action} onSubmit={async (params) => { await onSubmitForm(page.action, params); onClose(); }} />
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function titleOf(page: Page): string {
  if (page.level === "groups") return "All commands";
  if (page.level === "entries") return page.group.label;
  return page.action.label;
}

function EntryList({ entries, onPick }: { entries: MenuEntry[]; onPick: (entry: MenuEntry) => void }) {
  if (entries.length === 0) return <p className="p-4 text-sm text-muted-foreground">Nothing matches.</p>;
  return (
    <ul>
      {entries.map((entry) => (
        <li key={entry.id}>
          <button type="button" role="menuitem" aria-disabled={entry.isDisabled} onClick={() => onPick(entry)}
            className={cn(
              "flex min-h-14 w-full flex-col justify-center border-b px-4 py-2 text-left transition-colors duration-150 active:bg-accent lg:min-h-12",
              entry.isDisabled ? "cursor-not-allowed opacity-45" : "hover:bg-accent",
            )}>
            <span className="text-base">{entry.label}</span>
            <span className="truncate text-xs text-muted-foreground">{entry.description}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
