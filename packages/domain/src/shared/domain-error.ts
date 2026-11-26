/** Naruszenie reguły domenowej (niepoprawna wartość, złamany niezmiennik agregatu). */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export function invariant(condition: boolean, message: string): asserts condition {
  if (!condition) throw new DomainError(message);
}
