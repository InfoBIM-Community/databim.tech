/** The double click was on nothing the view draws as an element. It is not a failure: there is nothing to open. */
export class NoIfcElementAtClickError extends Error {
  constructor() {
    super('There is no IFC element at the double click.');
    this.name = 'NoIfcElementAtClickError';
  }
}
