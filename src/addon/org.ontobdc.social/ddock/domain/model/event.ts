/**
 * The events of the Social addon and the data each one carries. The addon adds them to the event map of the application
 * (`AppEventMap`) from here, so the core does not know the addon: it only needs this file to be part of the build.
 */
export type SocialEvents = {
  /** The person asked, in the ⋯ of the WhatsApp group, to import the conversations of the ZIP files they pick. */
  'presentation.social.whatsapp.import.requested': Record<string, never>;
};

declare module '@/ontobdc/shared/domain/model/event' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface AppEventMap extends SocialEvents {}
}
