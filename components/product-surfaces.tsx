import Link from "next/link";
import { ArrowRight, Check, LockKeyhole, Clock3 } from "lucide-react";
import type { ReactNode } from "react";
import type { PlanName } from "@/lib/plans";

export function PlanBadge({ plan = "Free" }: { plan?: PlanName }) {
  return (
    <span className={`plan-badge plan-${plan.toLowerCase()}`}>{plan}</span>
  );
}

export function LockedFeature({title,plan,children}:{
 title:string;plan?:Exclude<PlanName,"Free">;children?:ReactNode;
}) {
 const Icon=plan?LockKeyhole:Clock3;
 return <article className="access-card">
   <div className="access-emblem"><Icon size={25} aria-hidden/></div>
   <div>
   <div className="access-label">{plan?<><PlanBadge plan={plan}/> {plan === "Elite" ? "membership" : "or higher"}</>:"Currently Unavailable"}</div>
   <h2>{title}</h2><p>{children}</p>
   {plan?<><div className="access-links">
   <Link className="button" href={`/plans?focus=${plan.toLowerCase()}#${plan.toLowerCase()}`}>Upgrade to {plan} <ArrowRight size={16}/></Link>
   <Link className="button secondary" href="/plans">Compare Plans</Link>
   </div><small>Review plan details. Online upgrades are currently unavailable.</small></>:<>
   <p>Changing plans won’t enable this feature right now.</p>
   <div className="access-links"><Link className="button secondary" href="/research">Explore stock research <ArrowRight size={16}/></Link></div></>}
   </div>
 </article>
}

export function PlanFeatures({ features }: { features: readonly string[] }) {
  return (
    <ul className="plan-features">
      {features.map((feature) => (
        <li key={feature}>
          <Check size={15} /> {feature}
        </li>
      ))}
    </ul>
  );
}
