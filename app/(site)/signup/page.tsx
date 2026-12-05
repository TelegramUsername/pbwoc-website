import { redirect } from "next/navigation";

/** Signing up is the other side of the sign-in page. */
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  redirect(`/signin?mode=signup${next ? `&next=${encodeURIComponent(next)}` : ""}`);
}
