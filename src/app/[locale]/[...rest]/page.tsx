import { notFound } from "next/navigation";

/** Catch-all so unknown localized URLs render the localized not-found page with the site shell. */
export default function CatchAll() {
  notFound();
}
