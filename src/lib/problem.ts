/** An expected failure with a message written for the person who sees it. */
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}
