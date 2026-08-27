import { useMemo, useState } from 'react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { LOOKUP_OPTIONS, lookupOption } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate, lookupKey } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatCardRow, StatCard } from '@/components/StatCard';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { KanbanWidget, type KanbanCard, type KanbanColumn } from '@/components/widgets/KanbanWidget';
import { ChartWidget, ChartSkeleton } from '@/components/widgets/ChartWidget';
import {
  IconAlertTriangle,
  IconCheck,
  IconTrash,
  IconShield,
  IconClock,
  IconCirclePlus,
  IconUser,
} from '@tabler/icons-react';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { loeschanfragen, setLoeschanfragen, fetchAll } = data;

  const crud = useEntityCrud(data, {
    footer: (top) =>
      top.type === 'loeschanfragen'
        ? {
            label: top.record.fields.bestaetigung
              ? tx('Bereits bestätigt')
              : tx('Löschen bestätigen'),
            onClick: () => {
              if (!top.record.fields.bestaetigung) {
                void confirmEntry(top.record.record_id);
              }
            },
          }
        : undefined,
  });

  const clock = useClock();

  // Bestätigungs-Aktion
  async function confirmEntry(id: string) {
    const prev = loeschanfragen;
    setLoeschanfragen(prev =>
      prev.map(r =>
        r.record_id === id ? { ...r, fields: { ...r.fields, bestaetigung: true } } : r,
      ),
    );
    try {
      await LivingAppsService.updateLoeschanfragenEntry(id, { bestaetigung: true });
      undoToast(tx('Löschen bestätigt'), async () => {
        setLoeschanfragen(prev);
        try {
          await LivingAppsService.updateLoeschanfragenEntry(id, { bestaetigung: false });
        } catch {
          await fetchAll();
        }
      });
    } catch {
      await fetchAll();
    }
  }

  // Filter-State
  const [filterKategorie, setFilterKategorie] = useState<string | null>(null);

  // Abgeleitete Werte
  const offene = useMemo(
    () => loeschanfragen.filter(r => !r.fields.bestaetigung),
    [loeschanfragen],
  );
  const bestaetigt = useMemo(
    () => loeschanfragen.filter(r => r.fields.bestaetigung),
    [loeschanfragen],
  );
  const hochprioritaet = useMemo(
    () => offene.filter(r => lookupKey(r.fields.prioritaet) === 'hoch'),
    [offene],
  );
  const heute = useMemo(() => {
    const today = clock.toDateString();
    return loeschanfragen.filter(r => r.fields.antragsdatum && new Date(r.fields.antragsdatum).toDateString() === today);
  }, [loeschanfragen, clock]);

  // Kategorie-Filter angewendet
  const gefiltert = useMemo(
    () =>
      filterKategorie
        ? loeschanfragen.filter(r => lookupKey(r.fields.kategorie) === filterKategorie)
        : loeschanfragen,
    [loeschanfragen, filterKategorie],
  );

  // Kanban Spalten nach Priorität (INSIDE component body — locale-aware getter)
  const COLUMNS = useMemo<KanbanColumn[]>(
    () =>
      (LOOKUP_OPTIONS['loeschanfragen']?.['prioritaet'] ?? []).map(o => ({
        key: o.key,
        label: o.label,
        tone: o.key === 'hoch' ? ('destructive' as const) : o.key === 'mittel' ? ('warning' as const) : ('default' as const),
      })),
    [],
  );

  // Records → KanbanCards (nur offene, nach Kategorie gefiltert)
  const cards = useMemo<KanbanCard[]>(() => {
    const source = filterKategorie
      ? offene.filter(r => lookupKey(r.fields.kategorie) === filterKategorie)
      : offene;
    return source.map(r => {
      const prio = lookupKey(r.fields.prioritaet) ?? 'niedrig';
      const name = [r.fields.antragsteller_vorname, r.fields.antragsteller_nachname].filter(Boolean).join(' ') || tx('Unbekannt');
      return {
        id: `loeschanfragen:${r.record_id}`,
        column: prio,
        title: r.fields.titel ?? name,
        subtitle: (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <IconUser size={11} className="shrink-0" />
            {name}
            {r.fields.antragsdatum && (
              <span className="ml-1">{tx('&middot;')} {formatDate(r.fields.antragsdatum)}</span>
            )}
          </span>
        ),
        tone: prio === 'hoch' ? ('destructive' as const) : prio === 'mittel' ? ('warning' as const) : ('default' as const),
      };
    });
  }, [offene, filterKategorie]);

  // Kanban: Priorität ändern per Drag
  const handleCardMove = async (cardId: string, newColumn: string) => {
    const rid = cardId.split(':')[1];
    if (!rid) return;
    const prev = loeschanfragen;
    setLoeschanfragen(prev =>
      prev.map(r =>
        r.record_id === rid
          ? { ...r, fields: { ...r.fields, prioritaet: lookupOption('loeschanfragen', 'prioritaet', newColumn) } }
          : r,
      ),
    );
    try {
      await LivingAppsService.updateLoeschanfragenEntry(rid, { prioritaet: newColumn });
      const col = COLUMNS.find(c => c.key === newColumn);
      undoToast(tx`Priorität auf ${col?.label ?? newColumn} geändert`);
    } catch {
      await fetchAll();
    }
  };

  // ChartWidget rows
  const chartRows = useMemo(
    () =>
      loeschanfragen.map(r => ({
        id: `loeschanfragen:${r.record_id}`,
        data: r,
      })),
    [loeschanfragen],
  );

  // Kontextzeile
  const context = useMemo(() => {
    if (hochprioritaet.length > 0) {
      const names = hochprioritaet
        .slice(0, 3)
        .map(r => r.fields.titel ?? [r.fields.antragsteller_vorname, r.fields.antragsteller_nachname].filter(Boolean).join(' '))
        .filter(Boolean);
      return namen(names);
    }
    if (offene.length > 0) return null;
    return null;
  }, [hochprioritaet, offene]);

  // Überfällige Hero: hohe Priorität + unbestätigt
  const hero =
    hochprioritaet.length > 0 ? (
      <HeroBanner
        icon={<IconAlertTriangle size={18} />}
        action={{
          label: tx('Jetzt bestätigen'),
          onClick: () => void confirmEntry(hochprioritaet[0].record_id),
        }}
      >
        <b>{context ?? tx('Mehrere Anträge')}</b>{' '}
        {hochprioritaet.length === 1
          ? tx`— hohe Priorität, sofortige Löschung erforderlich.`
          : tx`— ${hochprioritaet.length} Anträge mit hoher Priorität.`}
      </HeroBanner>
    ) : undefined;

  // Worklist: offene Anträge nach Datum sortiert
  const worklistItems = useMemo(() => {
    return [...offene]
      .sort((a, b) => (a.fields.antragsdatum ?? '').localeCompare(b.fields.antragsdatum ?? ''))
      .slice(0, 8)
      .map(r => {
        const prio = lookupKey(r.fields.prioritaet);
        const name = [r.fields.antragsteller_vorname, r.fields.antragsteller_nachname]
          .filter(Boolean)
          .join(' ');
        return {
          id: r.record_id,
          title: (r.fields.titel ?? name) || tx('Ohne Titel'),
          secondLine: (
            <>
              <span
                className={
                  prio === 'hoch'
                    ? 'font-medium text-destructive'
                    : prio === 'mittel'
                      ? 'font-medium text-amber-600'
                      : 'text-muted-foreground'
                }
              >
                {r.fields.prioritaet?.label ?? prio}
              </span>
              {r.fields.antragsdatum && (
                <span className="text-muted-foreground"> {tx('&middot;')} {formatDate(r.fields.antragsdatum)}</span>
              )}
            </>
          ),
          action: {
            label: tx('Bestätigen'),
            onClick: () => void confirmEntry(r.record_id),
          },
        };
      });
  }, [offene]);

  // Worklist 2: Heute bestätigt
  const bestaetigtItems = useMemo(() => {
    return bestaetigt.slice(0, 5).map(r => {
      const name = [r.fields.antragsteller_vorname, r.fields.antragsteller_nachname]
        .filter(Boolean)
        .join(' ');
      return {
        id: r.record_id,
        title: (r.fields.titel ?? name) || tx('Ohne Titel'),
        secondLine: (
          <span className="text-emerald-600 font-medium">{tx('Bestätigt')}</span>
        ),
      };
    });
  }, [bestaetigt]);

  return (
    <div className="space-y-6">
      {/* Seitenkopf */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {gruss(clock)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {offene.length === 0
              ? tx('Alle Löschanfragen sind bearbeitet.')
              : hochprioritaet.length > 0
                ? tx`${hochprioritaet.length} Anträge mit hoher Priorität — sofortiger Handlungsbedarf.`
                : tx`${offene.length} offene Löschanfragen warten auf Bestätigung.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => crud.loeschanfragen.openCreate({})}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
        >
          <IconCirclePlus size={16} className="shrink-0" />
          {tx('Neue Anfrage')}
        </button>
      </div>

      <DashboardGrid
        variant="wide"
        hero={hero}
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Offen')}
              value={offene.length}
              icon={<IconClock size={16} className="shrink-0" />}
              tone={offene.length > 0 ? 'warning' : 'default'}
            />
            <StatStripItem
              title={tx('Hoch priorität')}
              value={hochprioritaet.length}
              icon={<IconAlertTriangle size={16} className="shrink-0" />}
              tone={hochprioritaet.length > 0 ? 'destructive' : 'default'}
            />
            <StatStripItem
              title={tx('Bestätigt')}
              value={bestaetigt.length}
              icon={<IconCheck size={16} className="shrink-0" />}
              tone={bestaetigt.length > 0 ? 'success' : 'default'}
            />
            <StatStripItem
              title={tx('Heute')}
              value={heute.length}
              icon={<IconShield size={16} className="shrink-0" />}
              tone="default"
            />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={COLUMNS}
            onCardClick={card => {
              const rid = card.id.split(':')[1];
              const rec = loeschanfragen.find(r => r.record_id === rid);
              if (rec) crud.loeschanfragen.openDetail(rec);
            }}
            onCardMove={handleCardMove}
            onAddCard={column => crud.loeschanfragen.openCreate({ prioritaet: column })}
          >
            {/* Kategorie-Filter */}
            <div className="flex flex-wrap items-center gap-2 pb-2">
              <span className="text-xs font-medium text-muted-foreground">{tx('Kategorie:')}</span>
              {(LOOKUP_OPTIONS['loeschanfragen']?.['kategorie'] ?? []).map(o => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => setFilterKategorie(k => (k === o.key ? null : o.key))}
                  className={`rounded-full px-3 py-0.5 text-xs font-medium transition-colors ${
                    filterKategorie === o.key
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  {o.label}
                </button>
              ))}
              {filterKategorie && (
                <button
                  type="button"
                  onClick={() => setFilterKategorie(null)}
                  className="text-xs text-muted-foreground hover:text-foreground ml-1"
                >
                  {tx('Zurücksetzen')}
                </button>
              )}
            </div>
          </KanbanWidget>
        }
        aside={
          <>
            <WorkList
              title={tx('Offene Anträge')}
              items={worklistItems}
              onItemClick={id => {
                const rec = loeschanfragen.find(r => r.record_id === id);
                if (rec) crud.loeschanfragen.openDetail(rec);
              }}
              empty={{
                text: tx('Keine offenen Anträge — alles erledigt!'),
                action: {
                  label: tx('Neue Anfrage erfassen'),
                  onClick: () => crud.loeschanfragen.openCreate({}),
                },
              }}
            />
            <div className="rounded-xl border bg-card p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <IconTrash size={16} className="shrink-0 text-muted-foreground" />
                <span className="text-sm font-semibold">{tx('Kategorienverteilung')}</span>
              </div>
              <ChartWidget
                title={tx('Anträge nach Kategorie')}
                rows={chartRows}
                dimension={{
                  kind: 'category',
                  accessor: r => r.data.fields.kategorie?.label ?? null,
                  label: tx('Kategorie'),
                }}
              />
            </div>
          </>
        }
      />

      {crud.surfaces}
    </div>
  );
}
