import type { User } from "@/lib/account/users";
import SignOutButton from "./SignOutButton";

/**
 * Shown to someone who opened a maintainer's sign-in link and then signed in with a
 * different address from the one it was sent to. The link only counts for that address,
 * so they are a contributor here, and without this they would not know why.
 */
export default function WrongLink({ user }: { user: User }) {
  if (!user.linkWasFor || user.roles.includes("maintainer")) return null;
  return (
    <div className="wrong-link" role="note">
      <b>You are not signed in as the maintainer.</b>
      <p>
        Your sign-in link was sent to {user.linkWasFor}, and you signed in as{" "}
        {user.email ?? "a different account"}. The link only works for the address it was sent to,
        so this account does not have your project. Sign out, open the link again, and use{" "}
        {user.linkWasFor}: set a password for it, or continue with Google using that address.
      </p>
      <SignOutButton />
    </div>
  );
}
