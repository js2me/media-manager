import { Show, createSignal } from "solid-js";
import { Search, ListFilter, RotateCcw } from "lucide-solid";
import { DatePicker } from "../../shared/ui/date-picker";
import { t } from "../../shared/i18n";
import { type LibraryModel, sortOrders } from "./model";
import { Select } from "../../shared/ui/select";

export function LibraryToolbar(props: { model: LibraryModel }) {
  const vm = props.model,
    s = vm.state;
  const [expanded, setExpanded] = createSignal(false);
  const hasFilters = () => Boolean(
    s.dateFrom || s.dateTo || s.extension ||
    s.filter !== "all" || s.order !== "deviceOrder",
  );
  return (
    <section class="library-tools" aria-label={t("libraryTools")}>
      <div class="toolbar-row">
        <label class="file-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label={t("searchFiles")}
            placeholder={t("search")}
            value={s.query}
            onInput={(e) => vm.patch({ query: e.currentTarget.value })}
          />
        </label>
        <button
          class="filter-toggle"
          aria-expanded={expanded()}
          aria-controls="library-filters"
          onClick={() => setExpanded((value) => !value)}
        >
          <ListFilter size={16} aria-hidden="true" />
          {t("filters")}
          <Show when={hasFilters()}><span class="filter-dot" aria-hidden="true" /></Show>
        </button>
        <Show when={hasFilters() || s.query}>
          <button
            class="tool-reset icon-button"
            title={t("resetTools")}
            aria-label={t("resetTools")}
            onClick={() =>
              vm.patch({
                query: "",
                dateFrom: "",
                dateTo: "",
                extension: "",
                filter: "all",
                order: "deviceOrder",
              })
            }
          >
            <RotateCcw size={16} aria-hidden="true" />
          </button>
        </Show>
      </div>
      <div id="library-filters" class="tool-fields" hidden={!expanded()}>
        <Show when={expanded()}>
          <Select label={t("fileType")} options={["all", "photo", "video"] as const}
            value={s.filter} text={t} onChange={(filter) => vm.patch({ filter })} />
          <Select label={t("format")} options={["", ...s.formats]} value={s.extension}
            text={(ext) => ext ? ext.toUpperCase() : t("anyFormat")}
            onChange={(extension) => vm.patch({ extension })} />
          <Select label={t("sortBy")} options={sortOrders} value={s.order} text={t}
            onChange={(order) => vm.patch({ order })} />
          <fieldset class="period-fields">
            <legend>{t("modifiedPeriod")}</legend>
            <DatePicker label={t("dateFrom")} value={s.dateFrom} max={s.dateTo}
              onChange={(dateFrom) => vm.patch({ dateFrom })} />
            <DatePicker label={t("dateTo")} value={s.dateTo} min={s.dateFrom}
              onChange={(dateTo) => vm.patch({ dateTo })} />
          </fieldset>
          <Show when={s.dateFrom && s.dateTo && s.dateFrom > s.dateTo}>
            <span role="alert">{t("invalidPeriod")}</span>
          </Show>
        </Show>
      </div>
    </section>
  );
}
