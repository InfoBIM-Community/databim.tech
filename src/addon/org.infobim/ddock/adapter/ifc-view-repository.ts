import type { IfcPinsPort, IfcViewPort } from '@/addon/org.infobim/ddock/domain/model/ifc-view';

/** An open 3D view of an IFC file of the container: the file by its path, the view and the pins over it. */
export type IfcOpenView = { item: string; view: IfcViewPort; pins: IfcPinsPort };

export class IfcViewRepository {
  private static instance: IfcViewRepository | null = null;

  private readonly views = new Map<string, IfcOpenView>();

  static getInstance(): IfcViewRepository {
    IfcViewRepository.instance ??= new IfcViewRepository();
    return IfcViewRepository.instance;
  }

  register(item: string, view: IfcViewPort, pins: IfcPinsPort): () => void {
    const open: IfcOpenView = { item, view, pins };
    this.views.set(item, open);
    return () => {
      if (this.views.get(item) === open) this.views.delete(item);
    };
  }

  get(item: string): IfcViewPort | undefined {
    return this.views.get(item)?.view;
  }

  /** Every 3D view that is open, in the order they were opened. */
  all(): IfcOpenView[] {
    return [...this.views.values()];
  }
}
