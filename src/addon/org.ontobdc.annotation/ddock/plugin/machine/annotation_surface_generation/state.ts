import { ProcessStateAdapter } from '@/ontobdc/shared/adapter/process-state';
import type { AnnotationSurfaceGenerationProcessStatePort } from './port';

/** The states of making the surface an annotation is drawn on: the document is read, drawn as an image by a renderer. */
export class AnnotationSurfaceGenerationProcessState extends ProcessStateAdapter implements AnnotationSurfaceGenerationProcessStatePort {
  static readonly UNDEFINED = new AnnotationSurfaceGenerationProcessState('__undefined__');
  static readonly SURFACE_DOCUMENT_READ = new AnnotationSurfaceGenerationProcessState('__surface_document_read__');
  static readonly SURFACE_RENDERER_FOUND = new AnnotationSurfaceGenerationProcessState('__surface_renderer_found__');
  static readonly SURFACE_IMAGE_RENDERED = new AnnotationSurfaceGenerationProcessState('__surface_image_rendered__');

  static getState(state: string): AnnotationSurfaceGenerationProcessState {
    return ProcessStateAdapter.named([
      AnnotationSurfaceGenerationProcessState.UNDEFINED,
      AnnotationSurfaceGenerationProcessState.SURFACE_DOCUMENT_READ,
      AnnotationSurfaceGenerationProcessState.SURFACE_RENDERER_FOUND,
      AnnotationSurfaceGenerationProcessState.SURFACE_IMAGE_RENDERED,
    ], state);
  }
}
