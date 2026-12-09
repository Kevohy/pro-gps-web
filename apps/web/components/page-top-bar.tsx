import { SiteHeader } from "@/components/site-header";

/** Top bar for inner pages: the same dark header as the home page, sticky.
 *  hideBusiness is accepted for the 404 page and ignored (the menu is the same everywhere). */
export function PageTopBar({
  hideBusiness: _hideBusiness,
}: { hideBusiness?: boolean } = {}) {
  return <SiteHeader solid />;
}
