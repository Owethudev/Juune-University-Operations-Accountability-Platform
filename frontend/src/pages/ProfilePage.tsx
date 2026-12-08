import { useEffect, useState } from "react";
import { apiBaseUrl, bearerHeaders, isRecord, responseJson } from "../app/api.js";
import type { SessionUser } from "../app/auth/AuthContext.js";
import { useAuth } from "../app/auth/AuthContext.js";
import { LoadingState } from "../components/LoadingState.js";

const roleLabels: Record<SessionUser["role"], string> = {
  employee: "Employee",
  department_manager: "Department manager",
  senior_leadership: "Senior leadership",
  platform_admin: "Platform administrator",
};

function isProfile(value: unknown, expectedId: string): value is SessionUser {
  return isRecord(value) &&
    value.id === expectedId &&
    typeof value.name === "string" &&
    typeof value.email === "string" &&
    (value.department === null || typeof value.department === "string") &&
    typeof value.role === "string" &&
    Object.hasOwn(roleLabels, value.role);
}

function ProfileFields({ profile }: { profile: SessionUser }) {
  return (
    <dl className="profile-details">
      <div className="profile-detail">
        <dt>Name</dt>
        <dd>{profile.name}</dd>
      </div>
      <div className="profile-detail">
        <dt>Institutional email</dt>
        <dd>{profile.email}</dd>
      </div>
      {profile.department && (
        <div className="profile-detail">
          <dt>Department</dt>
          <dd>{profile.department}</dd>
        </div>
      )}
      <div className="profile-detail">
        <dt>Role</dt>
        <dd>{roleLabels[profile.role]}</dd>
      </div>
    </dl>
  );
}

type ProfileResult = { status: "ready"; profile: SessionUser } | { status: "failed" } | null;

function VerifiedProfile({ userId, token }: { userId: string; token: string }) {
  const [result, setResult] = useState<ProfileResult>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`${apiBaseUrl()}/profile`, {
          headers: bearerHeaders(token),
          signal: controller.signal,
          cache: "no-store",
        });
        const profile = await responseJson(response);
        if (!controller.signal.aborted) {
          setResult(response.ok && isProfile(profile, userId)
            ? { status: "ready", profile }
            : { status: "failed" });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ status: "failed" });
      }
    })();
    return () => controller.abort();
  }, [userId, token, attempt]);

  if (!result) return <LoadingState label="Loading your profile…" />;
  if (result.status === "failed") {
    return (
      <>
        <p role="alert">Could not load your profile. Please try again.</p>
        <button className="button button-secondary" type="button" onClick={() => {
          setResult(null);
          setAttempt((previous) => previous + 1);
        }}>
          Retry loading profile
        </button>
      </>
    );
  }
  return <ProfileFields profile={result.profile} />;
}

export function ProfilePage({ user }: { user: SessionUser }) {
  const { signOut, accessToken, demoMode, demoAvailability } = useAuth();
  const preview = demoMode && demoAvailability !== "enabled";

  return (
    <section className="profile-panel" aria-labelledby="profile-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Account</p>
          <h2 id="profile-heading">Profile information</h2>
        </div>
        <button className="button button-secondary" type="button" onClick={signOut}>
          Sign out
        </button>
      </div>
      {preview ? (
        <>
          <ProfileFields profile={user} />
          <p className="read-only-note">Synthetic profile for UI preview only.</p>
        </>
      ) : (
        <>
          {accessToken ? (
            <VerifiedProfile key={JSON.stringify([user.id, accessToken])}
              userId={user.id} token={accessToken} />
          ) : (
            <p role="alert">Sign in again to load your profile.</p>
          )}
          <p className="read-only-note">Profile information is read-only.</p>
        </>
      )}
    </section>
  );
}
