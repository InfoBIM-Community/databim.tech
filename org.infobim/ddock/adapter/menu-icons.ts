/** Small outline icons for the entries of the ⋯ menus of the federation and of the files of the explorer and the buttons of the 3D view, drawn as the ones of the application are: one stroke, in the color of the text. */
const outline = (paths: string): string =>
  `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** A sight: take the camera to it. */
export const CENTER_ICON = outline('<circle cx="8" cy="8" r="3.2"/><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3"/>');

/** An "i" in a circle: what it is. */
export const DETAILS_ICON = outline('<circle cx="8" cy="8" r="6"/><path d="M8 7.2v3.6M8 5.2v.01"/>');

/** A map pin crossed out: take the pin off. */
export const HIDE_PIN_ICON = outline('<path d="M8 14s4.5-4 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 10 8 14 8 14z"/><path d="M2 2l12 12"/>');

/** A plus over a cube: add to the view that is open. */
export const ADD_TO_VIEW_ICON = outline('<path d="M8 1.5 13.5 4.5v6L8 13.5 2.5 10.5v-6z"/><path d="M8 6v4M6 8h4"/>');

/** A minus over a cube: remove from the view that is open. */
export const REMOVE_FROM_VIEW_ICON = outline('<path d="M8 1.5 13.5 4.5v6L8 13.5 2.5 10.5v-6z"/><path d="M6 8h4"/>');

/** An eye crossed out: take the element out of the view. */
export const HIDE_ICON = outline('<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="1.8"/><path d="M2 2l12 12"/>');

/** A star over two bars: federate every element of the model. */
export const FEDERATE_MODEL_ICON = outline('<path d="M8 1.2 9.37 4.3 12.68 4.66 10.16 6.89 10.88 10.2 8 8.54 5.12 10.2 5.84 6.89 3.32 4.66 6.63 4.3z"/><path d="M3.5 12.3h9M3.5 14.6h9"/>');

/** A shield with a check: the health of the model. */
export const VALIDATE_ICON = outline('<path d="M8 1.5 2.5 3.5v4c0 3.3 2.3 5.6 5.5 7 3.2-1.4 5.5-3.7 5.5-7v-4z"/><path d="m5.5 8 1.8 1.8L10.5 6.5"/>');

/** A magnifying glass: look into the drawing. */
export const INSPECT_ICON = outline('<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/>');

/** A sheet of paper with its corner folded: the paper of a drawing, whose white is made transparent or opaque. */
export const PAPER_ICON = outline('<path d="M3.5 1.5h6l3 3v10h-9z"/><path d="M9.5 1.5v3h3"/><path d="M5.5 8h5M5.5 10.5h5"/>');
