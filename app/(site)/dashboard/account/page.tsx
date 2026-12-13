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
              {user.email ?? "Not shared by your sign-in"}
              {user.email && !user.emailVerified && (
                <small>Not confirmed yet. Use the link we emailed you, then sign in again.</small>
              )}
            </dd>
          </div>
        </dl>
        <SignOutButton />
      </section>
    </div>
  );
}
