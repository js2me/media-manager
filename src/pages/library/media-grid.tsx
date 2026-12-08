import {
  batch,
  on,
  For,
  createEffect,
  createSignal,
  onMount,
  onCleanup,
  type JSX,
} from "solid-js";
import type { Media } from "../../entities/media";

const gap = 6;
const bufferRows = 2;

export function MediaGrid(props: {
  items: readonly Media[];
  count: number;
  children: (item: Media) => JSX.Element;
  selectionKey: string;
}) {
  let grid!: HTMLDivElement;
  const [columns, setColumns] = createSignal(1);
  const [tileSize, setTileSize] = createSignal(0);
  const rowHeight = () => tileSize() + gap;
  const [firstRow, setFirstRow] = createSignal(0);
  const [rowCount, setRowCount] = createSignal(1);
  let reset: (() => void) | undefined;

  onMount(() => {
    const pane = grid.closest("main")!;
    const narrow = window.matchMedia("(max-width: 680px)");
    let scroller: Element = pane;
    let origin = 0,
      height = 0,
      lastOffset = 0;
    let anchor = 0;
    let scrollFrame = 0,
      layoutFrame = 0;
    let initialized = false;

    function updateRows(offset: number, force: boolean) {
      const stride = rowHeight();
      const top = Math.max(0, Math.floor(offset / stride));
      const bottom = Math.max(
        top + 1,
        Math.ceil((offset + height) / stride),
      );
      // Keep several rows ready on both sides. Native scrolling between them
      // needs neither a DOM update nor a synchronous layout measurement.
      if (
        force ||
        top < firstRow() + 1 ||
        bottom > firstRow() + rowCount() - 1
      ) {
        const first = Math.max(0, top - bufferRows);
        setFirstRow(first);
        setRowCount(Math.ceil(height / stride) + 1 + 2 * bufferRows);
      }
    }

    function onScroll() {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        const offset = scroller.scrollTop - origin;
        if (offset === lastOffset) return;
        lastOffset = offset;
        anchor = Math.max(0, Math.floor(offset / rowHeight())) * columns();
        batch(() => updateRows(offset, false));
      });
    }

    function layout() {
      layoutFrame = 0;
      const oldScroller = scroller;
      scroller = narrow.matches ? document.scrollingElement! : pane;
      const rect = grid.getBoundingClientRect();
      const paneTop = narrow.matches
        ? 0
        : pane.getBoundingClientRect().top + pane.clientTop;
      origin = rect.top - paneTop + scroller.scrollTop;
      height = narrow.matches ? window.innerHeight : pane.clientHeight;
      const minTileSize = narrow.matches ? 104 : 164;
      const cols = Math.max(1, Math.floor((rect.width + gap) / (minTileSize + gap)));
      const size = Math.max(0, (rect.width - (cols - 1) * gap) / cols);
      const nextStride = size + gap;
      const oldStride = rowHeight();
      const reflow =
        initialized && (cols !== columns() || nextStride !== oldStride || oldScroller !== scroller);
      const preserve = reflow && lastOffset >= 0;
      const offset = preserve
        ? (Math.floor(Math.min(anchor, Math.max(0, props.count - 1)) / cols) +
            (lastOffset % oldStride) / oldStride) * nextStride
        : scroller.scrollTop - origin;
      batch(() => {
        setColumns(cols);
        setTileSize(size);
        updateRows(offset, true);
      });
      if (preserve) scroller.scrollTop = origin + offset;
      lastOffset = scroller.scrollTop - origin;
      if (!preserve)
        anchor = Math.max(0, Math.floor(lastOffset / nextStride)) * cols;
      initialized = true;
    }
    function scheduleLayout() {
      if (!layoutFrame) layoutFrame = requestAnimationFrame(layout);
    }
    reset = () => {
      if (scroller.scrollTop > origin)
        scroller.scrollTop = scroller === pane ? 0 : origin;
      anchor = 0;
      lastOffset = scroller.scrollTop - origin;
      batch(() => updateRows(lastOffset, true));
    };
    layout();
    const observer = new ResizeObserver(scheduleLayout);
    observer.observe(pane);
    // Header wrapping, scan notices and the toolbar can move the grid.
    observer.observe(grid.parentElement!);
    // On mobile the sidebar is above the grid in the document's scroll flow.
    if (pane.previousElementSibling) observer.observe(pane.previousElementSibling);
    window.addEventListener("resize", scheduleLayout);
    pane.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    onCleanup(() => {
      observer.disconnect();
      window.removeEventListener("resize", scheduleLayout);
      pane.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(scrollFrame);
      cancelAnimationFrame(layoutFrame);
    });
  });

  createEffect(
    on(
      () => props.selectionKey,
      () => reset?.(),
      { defer: true },
    ),
  );

  const start = () =>
    Math.min(firstRow(), Math.max(0, Math.ceil(props.count / columns()) - 1));
  const rows = () => {
    const first = start();
    const end = Math.min(
      first + rowCount(),
      Math.ceil(props.count / columns()),
    );
    return Array.from({ length: end - first }, (_, i) => first + i);
  };
  return (
    <div
      ref={grid}
      class="grid"
      style={{
        "--tile-gap": gap + "px",
        height:
          Math.max(0, Math.ceil(props.count / columns()) * rowHeight() - gap) +
          "px",
      }}
    >
      <For each={rows()}>
        {(row) => (
          <div
            class="grid-row"
            style={{
              top: row * rowHeight() + "px",
              height: tileSize() + "px",
              "grid-template-columns": `repeat(${columns()},minmax(0,1fr))`,
            }}
          >
            <For
              each={props.items.slice(
                row * columns(),
                Math.min(props.count, (row + 1) * columns()),
              )}
            >
              {props.children}
            </For>
          </div>
        )}
      </For>
    </div>
  );
}
