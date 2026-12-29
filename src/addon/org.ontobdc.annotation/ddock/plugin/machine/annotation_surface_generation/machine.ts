import source from './standard_annotation_surface_generation.yaml?raw';
import { StateEvaluatorAdapter } from '@/ontobdc/shared/adapter/state-evaluator';
import { StateTransitionHandlerAdapter } from '@/ontobdc/shared/adapter/state-transition-handler';
import { convertStatechart } from '@/ontobdc/shared/adapter/statechart-converter';
import type { DocumentImage } from '@/ontobdc/shared/domain/model/document-image';
import type { AnnotationSurfaceGenerationRequest, AnnotationSurfaceGenerationStateEvaluatorPort, AnnotationSurfaceGenerationStateTransitionHandlerPort } from './port';
import { AnnotationSurfaceGenerationProcessState } from './state';

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<Record<string, unknown>>('../../capability/transformation/*.ts');

class AnnotationSurfaceGenerationStateEvaluatorAdapter extends StateEvaluatorAdapter<AnnotationSurfaceGenerationProcessState> implements AnnotationSurfaceGenerationStateEvaluatorPort {}

/** Drives annotation_surface_generation. */
export class AnnotationSurfaceGenerationStateTransitionHandler extends StateTransitionHandlerAdapter<AnnotationSurfaceGenerationProcessState> implements AnnotationSurfaceGenerationStateTransitionHandlerPort {
  static readonly NAME = 'annotation_surface_generation';
  static readonly CAPABILITY_ID_PREFIX = 'org.annotations.plugin.capability.transformation.target.';
  static readonly STATE_CONTEXT_NAME = 'AnnotationSurfaceGenerationProcessStatePort';
  static readonly FINAL_STATE = AnnotationSurfaceGenerationProcessState.SURFACE_IMAGE_RENDERED;

  constructor(request: AnnotationSurfaceGenerationRequest) {
    super({
      name: AnnotationSurfaceGenerationStateTransitionHandler.NAME,
      capabilityIdPrefix: AnnotationSurfaceGenerationStateTransitionHandler.CAPABILITY_ID_PREFIX,
      stateContextName: AnnotationSurfaceGenerationStateTransitionHandler.STATE_CONTEXT_NAME,
      statechart: convertStatechart(source),
      states: AnnotationSurfaceGenerationProcessState,
      capabilities: capabilityImports,
      evaluator: AnnotationSurfaceGenerationStateEvaluatorAdapter,
    }, { document: request.document });
  }

  execute(): Promise<DocumentImage> {
    return this.run(() => {
      const rendered = this.context.etl.read(
        AnnotationSurfaceGenerationStateTransitionHandler.NAME, this.context.requestId,
        AnnotationSurfaceGenerationStateTransitionHandler.FINAL_STATE.name,
      );
      return (rendered?.result as { image: DocumentImage }).image;
    });
  }
}
