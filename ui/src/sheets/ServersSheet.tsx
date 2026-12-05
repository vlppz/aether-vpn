import { useState } from "react";
import { Activity, ArrowDownUp, Check, ClipboardPaste, ExternalLink, LifeBuoy, Pencil, Plus, RefreshCw, Rss, Search, Server, Trash, Zap } from "lucide-react";
import type { Subscription } from "../lib/types";
import { cn } from "../lib/cn";
import { daysUntil, formatBytes, formatRelative, hostOf } from "../lib/format";
import { openExternal } from "../lib/api";
import { setUi, useApp, type ServersTab } from "../store";
import { importClipboard, pingAll, refreshAllSubscriptions, refreshSubscription, removeSubscription, selectFastest } from "../store/actions";
import type { ServerSort } from "../store/reducers";
import { useNow } from "../hooks/useNow";
import { useLang, useT } from "../i18n";
import { ServerList } from "../components/ServerList";
import { SubscriptionDialog, type SubDialogState } from "../components/SubscriptionDialog";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Sheet } from "../components/ui/Sheet";
import { Button, IconButton } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Segmented } from "../components/ui/Segmented";
import { Menu } from "../components/ui/Menu";
import { EmptyState } from "../components/ui/EmptyState";

/** Opened by the server blob in the dock: pick a server, manage subscriptions. */
export function ServersSheet() {
  const t = useT();
  const open = useApp((s) => s.sheet === "servers");
  const tab = useApp((s) => s.serversTab);
  const close = () => setUi({ sheet: null });
  return (
    <Sheet
      open={open}
      onClose={close}
      label={t("servers.title")}
      header={
        <Segmented<ServersTab>
          label={t("servers.title")}
          value={tab}
          onChange={(v) => setUi({ serversTab: v })}
          className="ml-1"
          options={[
            { value: "servers", label: t("nav.servers") },
            { value: "subscriptions", label: t("nav.subscriptions") },
          ]}
        />
      }
    >
      {tab === "servers" ? <Servers onPicked={close} /> : <Subscriptions />}
    </Sheet>
  );
}

function Servers({ onPicked }: { onPicked: () => void }) {
  const t = useT();
  const count = useApp((s) => s.servers.length);
  const pinging = useApp((s) => Object.keys(s.pinging).length > 0);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ServerSort>("default");
  const [sortMenu, setSortMenu] = useState<{ x: number; y: number } | null>(null);
  const [fastBusy, setFastBusy] = useState(false);

  if (count === 0) {
    return (
      <div className="grid flex-1 place-items-center">
        <EmptyState art={<Server strokeWidth={1.5} />} title={t("servers.emptyTitle")}>
          <Button variant="primary" icon={<ClipboardPaste />} onClick={() => void importClipboard()}>
            {t("servers.emptyPaste")}
          </Button>
          <Button icon={<Plus />} onClick={() => setUi({ importOpen: true })}>
            {t("servers.import")}
          </Button>
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-1 px-3 pb-2">
        <Input
          icon={<Search />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query) {
              e.stopPropagation();
              setQuery("");
            }
          }}
          placeholder={t("servers.search")}
          aria-label={t("servers.search")}
          className="mr-1 min-w-0 flex-1"
        />
        <IconButton
          label={t("servers.sort")}
          className={cn(sort !== "default" && "text-accent")}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setSortMenu({ x: r.right, y: r.bottom + 6 });
          }}
        >
          <ArrowDownUp />
        </IconButton>
        <IconButton label={t("servers.pingAll")} onClick={() => void pingAll()} disabled={pinging}>
          <Activity className={cn(pinging && "animate-[breathe_.8s_ease-in-out_infinite]")} />
        </IconButton>
        <IconButton
          label={t("servers.fastest")}
          disabled={fastBusy}
          onClick={async () => {
            setFastBusy(true);
            await selectFastest();
            setFastBusy(false);
          }}
        >
          <Zap />
        </IconButton>
        <IconButton label={t("servers.import")} filled onClick={() => setUi({ importOpen: true })}>
          <Plus />
        </IconButton>
      </div>
      <ServerList query={query} sort={sort} onPicked={onPicked} />
      <Menu
        anchor={sortMenu}
        onClose={() => setSortMenu(null)}
        label={t("servers.sort")}
        items={(["default", "latency", "name"] as const).map((v) => ({
          label: t(`sort.${v}`),
          onSelect: () => setSort(v),
          hint: sort === v ? <Check className="size-3.5 text-accent" /> : undefined,
        }))}
      />
    </>
  );
}

function Subscriptions() {
  const t = useT();
  const subs = useApp((s) => s.subscriptions);
  const anyRefreshing = useApp((s) => Object.keys(s.refreshing).length > 0);
  const [dialog, setDialog] = useState<SubDialogState>(null);
  const [toDelete, setToDelete] = useState<Subscription | null>(null);

  return (
    <>
      {subs.length === 0 ? (
        <div className="grid flex-1 place-items-center">
          <EmptyState art={<Rss strokeWidth={1.5} />} title={t("subs.emptyTitle")}>
            <Button variant="primary" icon={<Plus />} onClick={() => setDialog({ mode: "add" })}>
              {t("subs.add")}
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 items-center gap-1 px-3 pb-2">
            <span className="label flex-1 pl-3">{t("subs.count", { n: subs.length })}</span>
            <IconButton label={t("subs.refreshAll")} disabled={anyRefreshing} onClick={() => void refreshAllSubscriptions()}>
              <RefreshCw className={cn(anyRefreshing && "animate-spin")} />
            </IconButton>
            <IconButton label={t("subs.add")} filled onClick={() => setDialog({ mode: "add" })}>
              <Plus />
            </IconButton>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-4">
            {subs.map((sub) => (
              <SubCard key={sub.id} sub={sub} onEdit={() => setDialog({ mode: "edit", sub })} onDelete={() => setToDelete(sub)} />
            ))}
          </div>
        </>
      )}
      <SubscriptionDialog state={dialog} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={!!toDelete}
        title={t("subs.deleteTitle")}
        body={t("subs.deleteBody", { name: toDelete?.name ?? "" })}
        confirmLabel={t("common.delete")}
        onConfirm={() => toDelete && void removeSubscription(toDelete.id)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

function Fact({ label, children, tone }: { label: string; children: React.ReactNode; tone?: "danger" }) {
  return (
    <div className="min-w-0">
      <dt className="label truncate">{label}</dt>
      <dd className={cn("mt-1 truncate text-[12.5px]", tone === "danger" ? "text-danger" : "text-ink")}>{children}</dd>
    </div>
  );
}

function SubCard({ sub, onEdit, onDelete }: { sub: Subscription; onEdit: () => void; onDelete: () => void }) {
  const t = useT();
  const lang = useLang();
  const now = useNow(30_000);
  const refreshing = useApp((s) => !!s.refreshing[sub.id]);
  const serverCount = useApp((s) => s.servers.filter((x) => x.subscriptionId === sub.id).length);

  const info = sub.info;
  const used = info ? info.upload + info.download : 0;
  const unlimited = !info || info.total === 0;
  const pct = !unlimited && info ? Math.min(100, (used / info.total) * 100) : 0;
  const days = info?.expire ? daysUntil(info.expire, now) : null;
  const expiring = days !== null && days < 3;

  return (
    <article className="card shrink-0 animate-[fade-in_.25s_ease-out] p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[14.5px] font-medium text-ink">{sub.name}</h3>
          <div className="mt-0.5 truncate text-[11px] text-ink-3" title={sub.url}>
            {hostOf(sub.url)}
          </div>
        </div>
        <div className="-mt-1 -mr-2 flex items-center">
          <IconButton label={t("subs.refresh")} size="sm" onClick={() => void refreshSubscription(sub.id)} disabled={refreshing}>
            <RefreshCw className={cn(refreshing && "animate-spin")} />
          </IconButton>
          <IconButton label={t("subs.edit")} size="sm" onClick={onEdit}>
            <Pencil />
          </IconButton>
          <IconButton label={t("subs.delete")} size="sm" onClick={onDelete} className="hover:text-danger">
            <Trash />
          </IconButton>
        </div>
      </div>

      {sub.announce && (
        <p data-selectable className="mt-3 rounded-[14px] bg-accent/10 px-3 py-2 text-[12.5px] leading-snug text-ink-2">
          {sub.announce}
        </p>
      )}

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="label">{t("subs.traffic")}</span>
          <span className="tabular text-[11.5px] text-ink-2">
            {unlimited ? `${formatBytes(used)} · ${t("subs.unlimited")}` : `${formatBytes(used)} / ${formatBytes(info!.total)} · ${pct.toFixed(0)}%`}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line-strong" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={unlimited ? undefined : Math.round(pct)} aria-label={t("subs.traffic")}>
          {!unlimited && (
            <div
              className={cn("h-full rounded-full transition-[width] duration-500 ease-out", pct > 90 ? "bg-danger" : pct > 75 ? "bg-warn" : "bg-accent")}
              style={{ width: `${Math.max(pct, 2)}%` }}
            />
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3">
        <Fact label={t("subs.expires")} tone={expiring ? "danger" : undefined}>
          {days === null ? t("subs.noExpiry") : formatRelative(info!.expire! * 1000, now, lang)}
        </Fact>
        <Fact label={t("subs.updatedLabel")}>{sub.lastUpdated ? formatRelative(sub.lastUpdated * 1000, now, lang) : t("subs.never")}</Fact>
        <Fact label={t("nav.servers")}>
          <span className="tabular">{serverCount}</span>
          <span className="text-ink-3"> · {sub.autoUpdate ? t("subs.everyHours", { n: sub.updateIntervalHours }) : t("subs.manualUpdate")}</span>
        </Fact>
      </dl>

      {sub.lastError && (
        <div className="mt-3 rounded-[14px] bg-danger/10 px-3 py-2">
          <div className="text-[12.5px] text-danger">{t("subs.lastError")}</div>
          <div data-selectable className="truncate text-[11px] text-ink-3" title={sub.lastError}>
            {sub.lastError}
          </div>
        </div>
      )}

      {(sub.supportUrl || sub.webPageUrl) && (
        <div className="mt-3 -mb-1 flex gap-1.5">
          {sub.supportUrl && (
            <Button size="sm" icon={<LifeBuoy />} onClick={() => void openExternal(sub.supportUrl!)}>
              {t("subs.support")}
            </Button>
          )}
          {sub.webPageUrl && (
            <Button size="sm" icon={<ExternalLink />} onClick={() => void openExternal(sub.webPageUrl!)}>
              {t("subs.website")}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
