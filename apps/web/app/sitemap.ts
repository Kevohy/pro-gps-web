import type { MetadataRoute } from "next";
import { sitePages, siteUrl } from "@/lib/seo";
import { allProducts } from "@/lib/shop/catalog";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const pages: MetadataRoute.Sitemap = sitePages.map((p) => ({
    url: `${siteUrl}${p.path === "/" ? "" : p.path}`,
    lastModified,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
  // Shop product pages.
  const products: MetadataRoute.Sitemap = allProducts()
    .filter((p) => !p.demo)
    .map((p) => ({ url: `${siteUrl}/shop/${p.slug}`, lastModified, changeFrequency: "weekly", priority: 0.8 }));
  return [...pages, ...products];
}
