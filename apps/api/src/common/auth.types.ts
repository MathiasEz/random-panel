export type AuthContext =
  | {
      kind: "user";
      userId: string;
      role: "STREAMER" | "OPERATOR" | "ADMIN";
    }
  | {
      kind: "agent";
      streamerId: string;
    };
