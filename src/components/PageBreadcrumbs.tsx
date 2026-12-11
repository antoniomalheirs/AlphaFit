import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";

type Crumb = {
  label: string;
  href?: string;
};

type Props = {
  items: Crumb[];
};

export default function PageBreadcrumbs({ items }: Props) {
  if (!items?.length) return null;

  // The page heading identifies the current page; breadcrumbs list its ancestors only.
  const allAncestors = items.slice(0, -1);
  const ancestors = allAncestors.length === 1 && allAncestors[0].href === "/app"
    ? []
    : allAncestors;
  if (!ancestors.length) return null;

  return (
    <nav
      aria-label="Caminho de navegação"
      className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
    >
      {ancestors.map((item, index) => {
        return (
          <span key={index} className="flex items-center gap-1.5 sm:gap-2">
            {index > 0 && (
              <ChevronRight className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground/50" />
            )}

            {item.href ? (
              <Link
                href={item.href}
                className="flex items-center gap-1 sm:gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                {index === 0 && <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
                <span className="max-w-[100px] sm:max-w-none truncate">{item.label}</span>
              </Link>
            ) : (
              <span className="font-medium text-foreground max-w-[120px] sm:max-w-none truncate">{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
