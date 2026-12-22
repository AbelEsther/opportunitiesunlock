export type Question = {
  id: string;
  topic: string;
  /** Questions of the same kind differ only in their numbers, so a test spreads them out. */
  kind: string;
  passage?: string;
  prompt: string;
  /** The correct answer is always first here. Tests shuffle the order before showing it. */
  options: readonly [string, string, string, string];
  why?: string;
  /** Set for questions taken from past JAMB papers. The rest are our own. */
  past?: true;
  /** Set when the paper had no answer key, so we worked the answer out ourselves. */
  worked?: true;
};
