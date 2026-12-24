const joinings = ["student", "mentor", "school"] as const;
export type Joining = (typeof joinings)[number];

/** Kept with the login when they join, because the link in the email does not always bring it back. */
export const joiningAs = (details: Record<string, unknown> | undefined) =>
  joinings.find((name) => name === details?.["joining_as"]);
