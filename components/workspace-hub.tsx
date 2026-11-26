import Link from "next/link";
import { workspaceSections } from "@/lib/navigation";
import { Panel, SectionTitle } from "./ui";

export function WorkspaceHub() {
  return (
    <Panel className="workspace-hub">
      <SectionTitle
        title="Explore your workspace"
        sub="Research, simulate and manage your account with one sign-in."
      />
      <div className="workspace-module-grid">
        {workspaceSections.map((section) => (
          <section key={section.label}>
            <h3>{section.label}</h3>
            <div>
              {section.items.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                  <span aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Panel>
  );
}
