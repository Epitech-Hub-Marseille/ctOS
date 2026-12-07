import type { OrgUnitKind } from "@ctos/contract";

export const KINDS: Record<OrgUnitKind, { label: string; plural: string; parent?: OrgUnitKind; deleted: string }> = {
  region: { label: "Regional area", plural: "Regional areas", deleted: "Its sites stay, without a region." },
  site: { label: "Site or branch", plural: "Sites and branches", parent: "region", deleted: "Its building plans, racks and network map are deleted with it. Departments stay." },
  department: { label: "Department", plural: "Departments", parent: "site", deleted: "People are taken out of it." },
  project: { label: "Project", plural: "Projects", deleted: "Its documentation and links are deleted, and it is removed from profiles." },
};
