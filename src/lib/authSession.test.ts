import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  refreshSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: authMocks.getSession,
      refreshSession: authMocks.refreshSession,
    },
  },
}));

import { requireValidSession } from "@/lib/authSession";

function createSession(expiresAtOffsetSeconds: number) {
  const nowInSeconds = Math.floor(Date.now() / 1000);

  return {
    access_token: "token",
    expires_at: nowInSeconds + expiresAtOffsetSeconds,
    user: {
      id: "user-1",
      email: "user@example.com",
    },
  } as const;
}

describe("requireValidSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the current session when it is still valid", async () => {
    const session = createSession(300);

    authMocks.getSession.mockResolvedValue({
      data: { session },
      error: null,
    });

    const result = await requireValidSession();

    expect(result.session).toBe(session);
    expect(result.user).toBe(session.user);
    expect(authMocks.refreshSession).not.toHaveBeenCalled();
  });

  it("refreshes the session when it is close to expiring", async () => {
    const expiringSession = createSession(30);
    const refreshedSession = {
      ...createSession(300),
      access_token: "fresh-token",
    };

    authMocks.getSession.mockResolvedValue({
      data: { session: expiringSession },
      error: null,
    });
    authMocks.refreshSession.mockResolvedValue({
      data: { session: refreshedSession },
      error: null,
    });

    const result = await requireValidSession();

    expect(authMocks.refreshSession).toHaveBeenCalledTimes(1);
    expect(result.session).toBe(refreshedSession);
    expect(result.user).toBe(refreshedSession.user);
  });
});
