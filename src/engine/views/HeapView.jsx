import ArrayView from './ArrayView';
import TreeSvg, { layoutHeap } from './TreeSvg';

/** Heap sort: the same data shown as an array and as the heap tree it represents. */
export default function HeapView({ state }) {
  const { array, heapSize = array.length, marks = {} } = state;
  const { nodes, edges } = layoutHeap(array, heapSize, marks);
  return (
    <div className="heap-view">
      <ArrayView state={{ ...state, display: 'bars', range: heapSize < array.length ? [0, Math.max(heapSize - 1, 0)] : null }} />
      <div className="heap-tree">
        <div className="view-caption">Heap (indices 0–{Math.max(heapSize - 1, 0)}) as a tree</div>
        {heapSize > 0 ? <TreeSvg nodes={nodes} edges={edges} label="Heap" /> : <p className="muted">Heap is empty — every element is in its final position.</p>}
      </div>
    </div>
  );
}
