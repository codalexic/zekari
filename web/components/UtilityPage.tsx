import Link from "next/link";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { ZekariMark } from "./ZekariMark";

export function UtilityPage({
  title,
  description,
  children,
}: {
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main lang="ka" className="mx-auto max-w-5xl px-[var(--workspace-gutter)] pb-12 pt-5 sm:pt-9">
      <Link href="/" className="ui-button ui-quiet -ml-2 !px-2">
        <span className="rotate-180"><WorkspaceIcon name="arrow" size={17} /></span>
        ზეკარი
      </Link>
      <header className="my-7 border-b border-line pb-6 sm:mb-8 sm:mt-10 sm:pb-8">
        <ZekariMark size={40} />
        <h1 className="mt-3 text-balance text-[clamp(2rem,5vw,3rem)] font-medium leading-tight">{title}</h1>
        <p className="mt-3 max-w-[44rem] text-base leading-relaxed text-secondary">{description}</p>
      </header>
      {children}
    </main>
  );
}
