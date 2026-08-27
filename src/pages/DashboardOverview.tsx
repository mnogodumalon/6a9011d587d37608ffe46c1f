import { useMemo, useState } from 'react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { LOOKUP_OPTIONS, lookupOption } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { lookupKey, formatDate } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { KanbanWidget, type KanbanCard, type KanbanColumn, type KanbanTone } from '@/components/widgets/KanbanWidget';
import { ChartWidget, type ChartRow } from '@/components/widgets/ChartWidget';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInbox,
  IconFlame,
  IconFileDescription,
} from '@tabler/icons-react';

function toneForPrioritaet(key: string | undefined): KanbanTone {
  if (key === 'hoch') return 'destructive';
  if (key === 'mittel') return 'warning';
  return 'default';
}

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { loeschanfragen, setLoeschanfragen, fetchAll } = data;
  const clock = useClock();

  const crud = useEntityCrud(data, {
    footer: (top) =>
      top.type === 'loeschanfragen' && !top.record.fields.bestaetigung
        ? {
            label: tx('Löschen bestätigen'),
            onClick: async () => {
              const rec = top.record;
              const prev = loeschanfragen.map(r => ({ ...r }));
              setLoeschanfragen(prev.map(r =>
                r.record_id === rec.record_id
                  ? { ...r, fields: { ...r.fields, bestaetigung: true } }
                  : r,
              ));
              try {
                await LivingAppsService.updateLoeschanfragenEntry(rec.record_id, { bestaetigung: true });
                undoToast(tx`${rec.fields.titel ?? rec.record_id} — bestätigt`, async () => {
                  setLoeschanfragen(prev);
                  await LivingAppsService.updateLoeschanfragenEntry(rec.record_id, { bestaetigung: false });
                });
              } catch {
                await fetchAll();
              }
            },
          }
        : undefined,
  });

  const enrichedLoeschanfragen = crud.enriched.loeschanfragen;

  // Columns: Priorität-Achse (Kanban-Spalten)
  const PRIO_COLUMNS = useMemo<KanbanColumn[]>(
    () =>
      (LOOKUP_OPTIONS['loeschanfragen']?.['prioritaet'] ?? []).map(o => ({
        key: o.key,
        label: o.label,
        tone: (o.key === 'hoch' ? 'destructive' : o.key === 'mittel' ? 'warning' : 'default') as KanbanTone,
      })),
    [],
  );

  // Kanban-Karten
  const cards = useMemo<KanbanCard[]>(
    () =>
      enrichedLoeschanfragen.map(r => {
        const prio = lookupKey(r.fields.prioritaet) ?? PRIO_COLUMNS[0]?.key ?? '';
        const bestaetigt = r.fields.bestaetigung;
        return {
          id: `loeschanfrage:${r.record_id}`,
          column: prio,
          title: r.fields.titel ?? tx('Ohne Titel'),
          subtitle: (
            <span className="flex flex-wrap gap-1 text-xs text-muted-foreground">
              <span>{r.fields.kategorie?.label ?? '—'}</span>
              {r.fields.antragsdatum && (
                <>
                  <span>·</span>
                  <span>{formatDate(r.fields.antragsdatum)}</span>
                </>
              )}
              {bestaetigt && (
                <>
                  <span>·</span>
                  <span className="text-emerald-600 font-medium">{tx('Bestätigt')}</span>
                </>
              )}
            </span>
          ),
          tone: bestaetigt ? 'success' : toneForPrioritaet(lookupKey(r.fields.prioritaet)),
        };
      }),
    [enrichedLoeschanfragen, PRIO_COLUMNS],
  );

  // KPI-Ableitungen
  const unbestaetigt = enrichedLoeschanfragen.filter(r => !r.fields.bestaetigung);
  const hochPrio = enrichedLoeschanfragen.filter(r => lookupKey(r.fields.prioritaet) === 'hoch');
  const bestaetigt = enrichedLoeschanfragen.filter(r => r.fields.bestaetigung);

  // Filter-State für KPI-Klick → WorkList
  const [filterKey, setFilterKey] = useState<'unbestaetigt' | 'hoch' | null>(null);

  const toggleFilter = (key: 'unbestaetigt' | 'hoch') =>
    setFilterKey(f => (f === key ? null : key));

  // WorkList-Einträge (offene hochpriorisierte Anträge)
  const workItems = useMemo(() => {
    const base = filterKey === 'hoch'
      ? hochPrio.filter(r => !r.fields.bestaetigung)
      : filterKey === 'unbestaetigt'
      ? unbestaetigt
      : hochPrio.filter(r => !r.fields.bestaetigung).slice(0, 8);

    return base.map(r => {
      const name = [r.fields.antragsteller_vorname, r.fields.antragsteller_nachname]
        .filter(Boolean)
        .join(' ') || tx('Unbekannt');
      return {
        id: r.record_id,
        title: r.fields.titel ?? tx('Ohne Titel'),
        secondLine: (
          <span className="text-xs">
            <span className="font-medium text-destructive">{r.fields.prioritaet?.label}</span>
            <span className="text-muted-foreground"> · {name}</span>
            {r.fields.antragsdatum && (
              <span className="text-muted-foreground"> · {formatDate(r.fields.antragsdatum)}</span>
            )}
          </span>
        ),
        action: {
          label: tx('Bestätigen'),
          onClick: async () => {
            const prev = loeschanfragen.map(x => ({ ...x }));
            setLoeschanfragen(prev.map(x =>
              x.record_id === r.record_id
                ? { ...x, fields: { ...x.fields, bestaetigung: true } }
                : x,
            ));
            try {
              await LivingAppsService.updateLoeschanfragenEntry(r.record_id, { bestaetigung: true });
              undoToast(tx`${r.fields.titel ?? r.record_id} — bestätigt`, async () => {
                setLoeschanfragen(prev);
                await LivingAppsService.updateLoeschanfragenEntry(r.record_id, { bestaetigung: false });
              });
            } catch {
              await fetchAll();
            }
          },
        },
      };
    });
  }, [enrichedLoeschanfragen, filterKey, hochPrio, unbestaetigt, loeschanfragen, setLoeschanfragen, fetchAll]);

  // ChartWidget-Rows für Kategorien-Verteilung
  type KatRow = ChartRow<{ kategorie: string | undefined }>;
  const chartRows: KatRow[] = useMemo(
    () =>
      enrichedLoeschanfragen.map(r => ({
        id: `loeschanfrage:${r.record_id}`,
        data: { kategorie: r.fields.kategorie?.label },
      })),
    [enrichedLoeschanfragen],
  );

  // Hero: unbestätigte hochprio-Anträge
  const hochUnbestaetigt = hochPrio.filter(r => !r.fields.bestaetigung);
  const erstHochUnbestaetigt = hochUnbestaetigt[0];

  const confirmFirst = async () => {
    if (!erstHochUnbestaetigt) return;
    const r = erstHochUnbestaetigt;
    const prev = loeschanfragen.map(x => ({ ...x }));
    setLoeschanfragen(prev.map(x =>
      x.record_id === r.record_id
        ? { ...x, fields: { ...x.fields, bestaetigung: true } }
        : x,
    ));
    try {
      await LivingAppsService.updateLoeschanfragenEntry(r.record_id, { bestaetigung: true });
      undoToast(tx`${r.fields.titel ?? r.record_id} — bestätigt`, async () => {
        setLoeschanfragen(prev);
        await LivingAppsService.updateLoeschanfragenEntry(r.record_id, { bestaetigung: false });
      });
    } catch {
      await fetchAll();
    }
  };

  // Kanban-Move (Priorität ändern per Drag)
  const moveCard = async (cardId: string, newColumn: string) => {
    const rid = cardId.split(':')[1];
    if (!rid) return;
    const prev = loeschanfragen.map(x => ({ ...x }));
    setLoeschanfragen(prev.map(x =>
      x.record_id === rid
        ? { ...x, fields: { ...x.fields, prioritaet: lookupOption('loeschanfragen', 'prioritaet', newColumn) } }
        : x,
    ));
    try {
      await LivingAppsService.updateLoeschanfragenEntry(rid, { prioritaet: newColumn });
      undoToast(tx`Priorität geändert`, async () => {
        setLoeschanfragen(prev);
        const old = prev.find(x => x.record_id === rid);
        if (old) {
          await LivingAppsService.updateLoeschanfragenEntry(rid, {
            prioritaet: lookupKey(old.fields.prioritaet) ?? undefined,
          });
        }
      });
    } catch {
      await fetchAll();
    }
  };

  // Kontextzeile
  const namenHoch = namen(hochUnbestaetigt.map(r =>
    [r.fields.antragsteller_vorname, r.fields.antragsteller_nachname].filter(Boolean).join(' '),
  ));
  const contextLine = hochUnbestaetigt.length > 0
    ? tx`${namenHoch} — dringende Löschanfragen warten auf Bestätigung.`
    : enrichedLoeschanfragen.length === 0
    ? tx('Noch keine Löschanfragen vorhanden.')
    : tx`${String(unbestaetigt.length)} offene Anfragen — alle im Blick.`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{gruss(clock)}</h1>
        <p className="text-muted-foreground mt-1">{contextLine}</p>
      </div>

      <DashboardGrid
        variant="wide"
        hero={
          hochUnbestaetigt.length > 0 && erstHochUnbestaetigt ? (
            <HeroBanner
              icon={<IconFlame size={18} />}
              action={{ label: tx('Jetzt bestätigen'), onClick: confirmFirst }}
            >
              <b>{hochUnbestaetigt.length === 1
                ? tx`1 dringende Anfrage`
                : tx`${String(hochUnbestaetigt.length)} dringende Anfragen`}</b>
              {' — '}
              {erstHochUnbestaetigt.fields.titel ?? tx('Ohne Titel')}
              {erstHochUnbestaetigt.fields.antragsdatum && (
                <> · {formatDate(erstHochUnbestaetigt.fields.antragsdatum)}</>
              )}
            </HeroBanner>
          ) : undefined
        }
        kpis={
          <StatStrip>
            <StatStripItem
              title={appLabel('loeschanfragen')}
              value={enrichedLoeschanfragen.length}
              icon={<IconInbox size={16} className="shrink-0" />}
            />
            <StatStripItem
              title={tx('Unbestätigt')}
              value={unbestaetigt.length}
              tone={unbestaetigt.length > 0 ? 'warning' : 'default'}
              icon={<IconFileDescription size={16} className="shrink-0" />}
              onClick={() => toggleFilter('unbestaetigt')}
              active={filterKey === 'unbestaetigt'}
            />
            <StatStripItem
              title={tx('Hohe Priorität')}
              value={hochPrio.length}
              tone={hochPrio.length > 0 ? 'destructive' : 'default'}
              icon={<IconAlertTriangle size={16} className="shrink-0" />}
              onClick={() => toggleFilter('hoch')}
              active={filterKey === 'hoch'}
            />
            <StatStripItem
              title={tx('Bestätigt')}
              value={bestaetigt.length}
              tone={bestaetigt.length > 0 ? 'success' : 'default'}
              icon={<IconCircleCheck size={16} className="shrink-0" />}
            />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={PRIO_COLUMNS}
            onCardClick={card => {
              const rid = card.id.split(':')[1];
              const rec = loeschanfragen.find(r => r.record_id === rid);
              if (rec) crud.loeschanfragen.openDetail(rec);
            }}
            onCardMove={moveCard}
            onAddCard={column => crud.loeschanfragen.openCreate({ prioritaet: column })}
          />
        }
        aside={
          <>
            <WorkList
              title={filterKey === 'hoch'
                ? tx('Hohe Priorität — offen')
                : filterKey === 'unbestaetigt'
                ? tx('Alle offenen Anfragen')
                : tx('Hohe Priorität — offen')}
              items={workItems}
              onItemClick={id => {
                const rec = loeschanfragen.find(r => r.record_id === id);
                if (rec) crud.loeschanfragen.openDetail(rec);
              }}
              empty={{
                text: tx('Keine offenen Hochprio-Anfragen — alles bestätigt.'),
                action: { label: tx('Neue Anfrage'), onClick: () => crud.loeschanfragen.openCreate({}) },
              }}
            />
            <ChartWidget
              title={tx('Anfragen nach Kategorie')}
              rows={chartRows}
              dimension={{ kind: 'category', accessor: r => r.data.kategorie ?? null }}
            />
          </>
        }
      />

      {crud.surfaces}
    </div>
  );
}
