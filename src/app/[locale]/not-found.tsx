import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { SearchForm } from "@/components/common/search-form";
import { categories } from "@/config/site";

export default function NotFound() {
  return (
    <div className="container-page py-16 text-center md:py-24">
      <p className="text-sm font-medium tracking-[0.2em] text-gold-text uppercase">Error 404</p>
      <h1 className="mt-2 text-3xl font-semibold text-primary md:text-5xl">
        We couldn&apos;t find that page
      </h1>
      <p className="mx-auto mt-4 max-w-md text-muted-foreground">
        The link may be old or the product may have sold out. Search for what you need or explore a
        collection.
      </p>
      <div className="mt-8 flex justify-center">
        <SearchForm id="notfound-search" />
      </div>
      <ul className="mt-8 flex flex-wrap justify-center gap-3">
        {categories.map((c) => (
          <li key={c.slug}>
            <Button asChild variant="outline">
              <Link href={`/shop/${c.slug}`}>{c.name}</Link>
            </Button>
          </li>
        ))}
      </ul>
      <p className="mt-8">
        <Link href="/" className="text-primary underline">
          Back to home
        </Link>
      </p>
    </div>
  );
}
