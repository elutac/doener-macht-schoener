import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getGroupsOf } from "@/lib/groups";
import { PageHeader } from "@/components/ui";
import CreateGroupForm from "./CreateGroupForm";
import GroupCard from "./GroupCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gruppen" };

export default async function GroupsPage() {
  const user = await requireUser("/groups");
  const groups = await getGroupsOf(user.id);
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader
        eyebrow="Deine Leute"
        title="Gruppen"
        subtitle="Filtere Rankings, Scores und Statistik auf die Bewertungen einer Gruppe. Deine Bewertungen zählen automatisch in allen deinen Gruppen."
      />
      {groups.map((g) => (
        <GroupCard key={g.id} group={g} userId={user.id} />
      ))}
      <CreateGroupForm first={groups.length === 0} />
    </div>
  );
}
