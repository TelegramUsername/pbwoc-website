import SignOutButton from "@/components/account/SignOutButton";
import { requireMember } from "@/lib/account/users";

export default async function Account() {
  const user = await requireMember("/dashboard/account");
  return (
    <div className="account">
      <section>
        <h2>Your account</h2>
        <dl>
          <div>
            <dt>Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              {user.email ?? "Not shared by your sign-in"}
              {user.email && !user.emailVerified && (
                <small>Not confirmed yet. Use the link we emailed you, then sign in again.</small>
              )}
            </dd>
          </div>
          <div>
            <dt>GitHub</dt>
            <dd>
              <a
                href={`https://github.com/${user.github?.login}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {user.github?.login}
              </a>
            </dd>
          </div>
          <div>
            <dt>Country</dt>
            <dd>{user.country}</dd>
          </div>
        </dl>
        <SignOutButton />
      </section>
    </div>
  );
}
