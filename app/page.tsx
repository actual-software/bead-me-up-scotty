import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Launcher } from "@/components/launcher";
import { getProject } from "@/lib/config";

type Props = {
  searchParams: Promise<{ all?: string }>;
};

export default async function Page({ searchParams }: Props) {
  // SCOTTY_DEFAULT_PROJECT opens that project instead of the project list;
  // /?all=1 (the "All projects" links) still shows the list.
  await connection();
  const id = process.env.SCOTTY_DEFAULT_PROJECT;
  if (id && !(await searchParams).all && getProject(id)) redirect(`/p/${encodeURIComponent(id)}`);
  return <Launcher />;
}
