import type { Loeschanfragen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';

export interface LoeschanfragenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Loeschanfragen;
}

export function LoeschanfragenDetails({
  record,
}: LoeschanfragenDetailsProps) {
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('loeschanfragen', 'titel')} value={record.fields.titel} format="text" />
        <RecordField label={fieldLabel('loeschanfragen', 'beschreibung')} value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('loeschanfragen', 'kategorie')} value={record.fields.kategorie} format="pill" />
        <RecordField label={fieldLabel('loeschanfragen', 'prioritaet')} value={record.fields.prioritaet} format="pill" />
        <RecordField label={fieldLabel('loeschanfragen', 'antragsteller_vorname')} value={record.fields.antragsteller_vorname} format="text" />
        <RecordField label={fieldLabel('loeschanfragen', 'antragsteller_nachname')} value={record.fields.antragsteller_nachname} format="text" />
        <RecordField label={fieldLabel('loeschanfragen', 'antragsteller_email')} value={record.fields.antragsteller_email} format="email" />
        <RecordField label={fieldLabel('loeschanfragen', 'antragsdatum')} value={record.fields.antragsdatum} format="date" />
        <RecordField label={fieldLabel('loeschanfragen', 'bestaetigung')} value={record.fields.bestaetigung} format="bool" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.LOESCHANFRAGEN} recordId={record.record_id} />
    </>
  );
}
