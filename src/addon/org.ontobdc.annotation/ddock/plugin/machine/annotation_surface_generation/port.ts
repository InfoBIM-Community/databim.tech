import type { ProcessStatePort, StateEvaluatorPort, StateTransitionHandlerPort } from '@/ontobdc/shared/domain/model/worker';
import type { DocumentImage } from '@/ontobdc/shared/domain/model/document-image';

/** Base contract of the states of annotation_surface_generation. */
export type AnnotationSurfaceGenerationProcessStatePort = ProcessStatePort;

/** Says which state a run of annotation_surface_generation is already in. */
export type AnnotationSurfaceGenerationStateEvaluatorPort = StateEvaluatorPort<AnnotationSurfaceGenerationProcessStatePort>;

export interface AnnotationSurfaceGenerationStateTransitionHandlerPort extends StateTransitionHandlerPort<AnnotationSurfaceGenerationProcessStatePort> {
  /** Walks the statechart to a final state. */
  execute(): Promise<DocumentImage>;
}

/** What making the surface is asked with: the path, in the container, of the document to draw. */
export type AnnotationSurfaceGenerationRequest = {
  document: string;
};
