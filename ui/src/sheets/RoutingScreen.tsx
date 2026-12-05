import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash } from "lucide-react";
import type { RoutingSettings, Rule, RuleKind, RuleTarget } from "../lib/types";
import { cn } from "../lib/cn";
import { useApp } from "../store";
import { updateSettings } from "../store/actions";
import { useT } from "../i18n";
import { Group, SettingRow } from "../components/ui/SettingRow";
import { Switch } from "../components/ui/Switch";
import { Select } from "../components/ui/Select";
import { Segmented } from "../components/ui/Segmented";
import { TagInput } from "../components/ui/TagInput";
import { IconButton } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

const KNOWN_REGIONS = ["ru", "cn", "ir"];

const routing = (mut: (r: RoutingSettings) => void, delay = 0) => updateSettings((s) => mut(s.core.routing), delay);

/** Everything about what goes through the tunnel, below the preset switch on the settings menu. */
export function RoutingScreen() {
  const t = useT();
  const r = useApp((s) => s.settings.core.routing);
  const [customRegion, setCustomRegion] = useState(!KNOWN_REGIONS.includes(r.region));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 pt-1 pb-5">
      <Group>
        <AnimatePresence initial={false}>
          {r.preset === "smart" && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <SettingRow label={t("routing.region")} hint={t("routing.regionDesc")}>
                {customRegion && (
                  <Input
                    aria-label={t("routing.regionCode")}
                    placeholder="··"
                    value={r.region}
                    maxLength={2}
                    className="w-16"
                    onChange={(e) => routing((x) => void (x.region = e.target.value.toLowerCase().replace(/[^a-z]/g, "")), 400)}
                  />
                )}
                <Select
                  label={t("routing.region")}
                  value={customRegion ? "other" : r.region}
                  onChange={(v) => {
                    if (v === "other") setCustomRegion(true);
                    else {
                      setCustomRegion(false);
                      routing((x) => void (x.region = v));
                    }
                  }}
                  options={[
                    { value: "ru", label: t("region.ru") },
                    { value: "cn", label: t("region.cn") },
                    { value: "ir", label: t("region.ir") },
                    { value: "other", label: t("region.other") },
                  ]}
                />
              </SettingRow>
            </motion.div>
          )}
        </AnimatePresence>
        <SettingRow label={t("routing.bypassLan")} hint={t("routing.bypassLanDesc")}>
          <Switch label={t("routing.bypassLan")} checked={r.bypassLan} onChange={(v) => routing((x) => void (x.bypassLan = v))} />
        </SettingRow>
        <SettingRow label={t("routing.blockAds")} hint={t("routing.blockAdsDesc")}>
          <Switch label={t("routing.blockAds")} checked={r.blockAds} onChange={(v) => routing((x) => void (x.blockAds = v))} />
        </SettingRow>
        <SettingRow label={t("routing.domainStrategy")} hint={t("routing.domainStrategyDesc")}>
          <Select
            label={t("routing.domainStrategy")}
            value={r.domainStrategy}
            onChange={(v) => routing((x) => void (x.domainStrategy = v))}
            options={(["AsIs", "IPIfNonMatch", "IPOnDemand"] as const).map((v) => ({ value: v, label: t(`ds.${v}`) }))}
          />
        </SettingRow>
      </Group>
      <Rules rules={r.rules} />
    </div>
  );
}

function Rules({ rules }: { rules: Rule[] }) {
  const t = useT();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    routing((r) => {
      const from = r.rules.findIndex((x) => x.id === active.id);
      const to = r.rules.findIndex((x) => x.id === over.id);
      r.rules = arrayMove(r.rules, from, to);
    });
  };

  const addRule = () =>
    routing((r) => {
      r.rules.push({ id: crypto.randomUUID(), enabled: true, kind: "domain", values: [], target: "proxy" });
    });

  return (
    <section title={t("routing.rulesDesc")}>
      <div className="mb-2 flex min-h-7 items-center gap-2 px-4">
        <h3 className="label flex-1">{t("routing.rules")}</h3>
        <IconButton label={t("routing.addRule")} size="sm" filled onClick={addRule} className="-mr-2.5">
          <Plus />
        </IconButton>
      </div>
      {rules.length === 0 ? (
        <button type="button" onClick={addRule} className="card w-full px-6 py-7 text-center text-[13px] text-ink-3 transition-colors hover:text-ink-2">
          {t("routing.noRules")}
        </button>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={rules.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <ul className="flex flex-col gap-2">
              {rules.map((rule) => (
                <RuleCard key={rule.id} rule={rule} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </section>
  );
}

const TARGET_TONE: Record<RuleTarget, string> = {
  proxy: "var(--accent)",
  direct: "var(--ok)",
  block: "var(--danger)",
};

/** One rule: what to match and where to send it on the first line, the values and a note below. */
function RuleCard({ rule }: { rule: Rule }) {
  const t = useT();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: rule.id });
  const patch = (mut: (r: Rule) => void, delay = 0) =>
    routing((r) => {
      const target = r.rules.find((x) => x.id === rule.id);
      if (target) mut(target);
    }, delay);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className={cn("relative animate-[fade-in_.25s_ease-out] p-2.5", isDragging ? "float" : "card")}
    >
      <div className="flex items-center gap-1.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-label={t("rule.drag")}
          className="grid h-8 w-5 shrink-0 cursor-grab touch-none place-items-center rounded-full text-ink-3 hover:text-ink active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-3.5" />
        </button>
        <Select<RuleKind>
          size="sm"
          label={t("rule.kind")}
          value={rule.kind}
          onChange={(v) => patch((r) => void (r.kind = v))}
          options={(["domain", "ip", "process", "port"] as const).map((k) => ({ value: k, label: t(`rule.kind.${k}`) }))}
          className={cn("min-w-0 flex-1", !rule.enabled && "opacity-50")}
        />
        <Switch size="sm" label={t("rule.enabled")} checked={rule.enabled} onChange={(v) => patch((r) => void (r.enabled = v))} />
        <IconButton label={t("rule.delete")} size="sm" className="hover:text-danger" tooltip={false} onClick={() => routing((r) => void (r.rules = r.rules.filter((x) => x.id !== rule.id)))}>
          <Trash />
        </IconButton>
      </div>
      <div className={cn("mt-2 flex flex-col gap-2", !rule.enabled && "opacity-50")}>
        <Segmented<RuleTarget>
          block
          size="sm"
          label={t("rule.target")}
          value={rule.target}
          onChange={(v) => patch((r) => void (r.target = v))}
          options={(["proxy", "direct", "block"] as const).map((v) => ({ value: v, label: t(`rule.target.${v}`), dot: TARGET_TONE[v] }))}
        />
        <TagInput label={t(`rule.kind.${rule.kind}`)} values={rule.values} placeholder={t(`rule.ph.${rule.kind}`)} onChange={(values) => patch((r) => void (r.values = values), 300)} />
        {rule.kind === "process" && <p className="px-3 text-[11.5px] text-ink-3">{t("rule.processHint")}</p>}
        <input
          aria-label={t("rule.note")}
          placeholder={t("rule.note")}
          value={rule.note ?? ""}
          spellCheck={false}
          onChange={(e) => patch((r) => void (r.note = e.target.value || undefined), 600)}
          className="h-6 bg-transparent px-3 text-[12px] text-ink-2 outline-none placeholder:text-ink-3/70 focus-visible:outline-none"
        />
      </div>
    </li>
  );
}
