import { useDashboardData } from '@/hooks/useDashboardData';
import type { Testergebnis } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TestergebnisDialog } from '@/components/dialogs/TestergebnisDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconClipboardList,
  IconClock, IconLoader2, IconCircleCheck, IconCircleX,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a901643b4b2e78da029c15e';
const REPAIR_ENDPOINT = '/claude/build/repair';

const STATUS_COLUMNS = [
  { key: 'offen', label: 'Offen', icon: <IconClock size={16} className="shrink-0" />, color: 'bg-amber-50 border-amber-200', headerColor: 'bg-amber-100 text-amber-800', badgeColor: 'bg-amber-100 text-amber-700' },
  { key: 'in_bearbeitung', label: 'In Bearbeitung', icon: <IconLoader2 size={16} className="shrink-0" />, color: 'bg-blue-50 border-blue-200', headerColor: 'bg-blue-100 text-blue-800', badgeColor: 'bg-blue-100 text-blue-700' },
  { key: 'abgeschlossen', label: 'Abgeschlossen', icon: <IconCircleCheck size={16} className="shrink-0" />, color: 'bg-green-50 border-green-200', headerColor: 'bg-green-100 text-green-800', badgeColor: 'bg-green-100 text-green-700' },
  { key: 'fehlgeschlagen', label: 'Fehlgeschlagen', icon: <IconCircleX size={16} className="shrink-0" />, color: 'bg-red-50 border-red-200', headerColor: 'bg-red-100 text-red-800', badgeColor: 'bg-red-100 text-red-700' },
];

export default function DashboardOverview() {
  const { testergebnis, loading, error, fetchAll } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Testergebnis | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Testergebnis | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<string | undefined>(undefined);

  const statusOptions = LOOKUP_OPTIONS['testergebnis']?.status ?? [];

  const byStatus = useMemo(() => {
    const map: Record<string, Testergebnis[]> = {};
    for (const col of STATUS_COLUMNS) map[col.key] = [];
    for (const t of testergebnis) {
      const key = t.fields.status?.key ?? 'offen';
      if (map[key]) map[key].push(t);
      else map['offen'].push(t);
    }
    return map;
  }, [testergebnis]);

  const totalOffen = byStatus['offen']?.length ?? 0;
  const totalInBearbeitung = byStatus['in_bearbeitung']?.length ?? 0;
  const totalAbgeschlossen = byStatus['abgeschlossen']?.length ?? 0;
  const totalFehlgeschlagen = byStatus['fehlgeschlagen']?.length ?? 0;

  const handleCreate = async (fields: Testergebnis['fields']) => {
    await LivingAppsService.createTestergebni(fields);
    fetchAll();
  };

  const handleEdit = async (fields: Testergebnis['fields']) => {
    if (!editRecord) return;
    await LivingAppsService.updateTestergebni(editRecord.record_id, fields);
    fetchAll();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteTestergebni(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  const openCreate = (statusKey?: string) => {
    setEditRecord(null);
    setDefaultStatus(statusKey);
    setDialogOpen(true);
  };

  const openEdit = (record: Testergebnis) => {
    setEditRecord(record);
    setDefaultStatus(undefined);
    setDialogOpen(true);
  };

  const getDefaultValues = () => {
    if (editRecord) return editRecord.fields;
    if (defaultStatus) {
      const opt = statusOptions.find(o => o.key === defaultStatus);
      return opt ? { status: opt } : undefined;
    }
    return undefined;
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Test-Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Alle Testergebnisse im Überblick</p>
        </div>
        <Button onClick={() => openCreate()} className="shrink-0">
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Neues Testergebnis
        </Button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Offen"
          value={String(totalOffen)}
          description="Ausstehend"
          icon={<IconClock size={18} className="text-amber-500" />}
        />
        <StatCard
          title="In Bearbeitung"
          value={String(totalInBearbeitung)}
          description="Aktiv"
          icon={<IconLoader2 size={18} className="text-blue-500" />}
        />
        <StatCard
          title="Abgeschlossen"
          value={String(totalAbgeschlossen)}
          description="Erfolgreich"
          icon={<IconCircleCheck size={18} className="text-green-500" />}
        />
        <StatCard
          title="Fehlgeschlagen"
          value={String(totalFehlgeschlagen)}
          description="Mit Fehler"
          icon={<IconCircleX size={18} className="text-red-500" />}
        />
      </div>

      {/* Kanban Board */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {STATUS_COLUMNS.map(col => {
          const cards = byStatus[col.key] ?? [];
          return (
            <div key={col.key} className={`rounded-2xl border ${col.color} flex flex-col overflow-hidden`}>
              {/* Column Header */}
              <div className={`px-4 py-3 flex items-center justify-between ${col.headerColor}`}>
                <div className="flex items-center gap-2 min-w-0">
                  {col.icon}
                  <span className="font-semibold text-sm truncate">{col.label}</span>
                  <Badge className={`ml-1 text-xs px-1.5 py-0 ${col.badgeColor} border-0`}>
                    {cards.length}
                  </Badge>
                </div>
                <button
                  onClick={() => openCreate(col.key)}
                  className="p-1 rounded-lg hover:bg-black/10 transition-colors shrink-0"
                  title={`${col.label} hinzufügen`}
                >
                  <IconPlus size={14} />
                </button>
              </div>

              {/* Cards */}
              <div className="flex flex-col gap-2 p-3 flex-1 min-h-[120px]">
                {cards.length === 0 && (
                  <button
                    onClick={() => openCreate(col.key)}
                    className="flex flex-col items-center justify-center gap-1.5 py-6 rounded-xl border-2 border-dashed border-current/20 text-muted-foreground hover:border-current/40 hover:bg-white/50 transition-colors w-full"
                  >
                    <IconClipboardList size={20} stroke={1.5} />
                    <span className="text-xs">Eintrag hinzufügen</span>
                  </button>
                )}
                {cards.map(record => (
                  <KanbanCard
                    key={record.record_id}
                    record={record}
                    onEdit={openEdit}
                    onDelete={setDeleteTarget}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Dialog */}
      <TestergebnisDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={editRecord ? handleEdit : handleCreate}
        defaultValues={getDefaultValues()}
        enablePhotoScan={AI_PHOTO_SCAN['Testergebnis']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Testergebnis']}
      />

      {/* Confirm Delete */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Testergebnis löschen"
        description={`Soll "${deleteTarget?.fields.titel ?? 'dieser Eintrag'}" wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function KanbanCard({
  record,
  onEdit,
  onDelete,
}: {
  record: Testergebnis;
  onEdit: (r: Testergebnis) => void;
  onDelete: (r: Testergebnis) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-white/80 shadow-sm p-3 flex flex-col gap-2 hover:shadow-md transition-shadow">
      {/* Title + Actions */}
      <div className="flex items-start justify-between gap-2 min-w-0">
        <span className="font-semibold text-sm text-foreground leading-snug line-clamp-2 min-w-0">
          {record.fields.titel || '(Ohne Titel)'}
        </span>
        <div className="flex gap-0.5 shrink-0">
          <button
            onClick={() => onEdit(record)}
            className="p-1 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            title="Bearbeiten"
          >
            <IconPencil size={13} />
          </button>
          <button
            onClick={() => onDelete(record)}
            className="p-1 rounded-md hover:bg-red-50 transition-colors text-muted-foreground hover:text-red-600"
            title="Löschen"
          >
            <IconTrash size={13} />
          </button>
        </div>
      </div>

      {/* Description */}
      {record.fields.beschreibung && (
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
          {record.fields.beschreibung}
        </p>
      )}

      {/* Ergebnis */}
      {record.fields.ergebnis && (
        <div className="text-xs text-foreground/70 bg-muted/50 rounded-lg px-2 py-1 line-clamp-2">
          <span className="font-medium">Ergebnis: </span>{record.fields.ergebnis}
        </div>
      )}

      {/* Footer: date */}
      {record.fields.datum && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
          <IconClock size={11} className="shrink-0" />
          <span>{formatDate(record.fields.datum)}</span>
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
