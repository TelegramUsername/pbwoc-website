import ProfileSetup from "@/components/account/ProfileSetup";
import SignOutButton from "@/components/account/SignOutButton";
import { answersOf, kindOf, requireMember } from "@/lib/account/users";

/** The Account tab: the profile, editable, and how this person signs in. */
export default async function Account() {
  const user = await requireMember("/dashboard/account");
  return (
    <div className="account-page">
      <ProfileSetup
        mode="edit"
        kind={kindOf(user)}
        answers={answersOf(user)}
        github={user.github?.login ?? null}
        resume={
          user.resume
            ? { id: user.resume.id, name: user.resume.name, size: user.resume.size }
            : null
        }
        picture={
          user.picture
            ? { id: user.picture.id, name: user.picture.name, size: user.picture.size }
            : null
        }
      />

      <section className="profile-card account-signin">
        <h2>Signing in</h2>
        <dl>
          <div>
            <dt>Email</dt>
            <dd>
              {/* No "not confirmed" note: a contributor's account works the same either way, and
                  nobody who signs in with GitHub is ever sent a link to confirm with. */}
              {user.email ?? "Not shared by your sign-in"}
            </dd>
          </div>
        </dl>
        <SignOutButton />
      </section>
    </div>
  );
}
