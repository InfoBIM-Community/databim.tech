/** The element at the double click has no GlobalId, which is what names it to the command that inspects it. */
export class IfcElementWithoutGlobalIdError extends Error {
  constructor() {
    super('The IFC element has no GlobalId.');
    this.name = 'IfcElementWithoutGlobalIdError';
  }
}
