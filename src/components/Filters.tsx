import { RANGE_OPTIONS } from '../lib/settings';
import type { Commodity } from '../lib/types';
import { ComboField, Segmented, SelectField } from './Fields';

type Props = {
  commodities: Commodity[];
  commodityId: string;
  onCommodity: (id: string) => void;
  provinces?: string[];
  province?: string;
  onProvince?: (p: string) => void;
  rangeDays?: number;
  onRange?: (days: number) => void;
};

export function Filters(props: Props) {
  return (
    <section className="panel toolbar" aria-label="Filter data">
      <SelectField
        label="Komoditas"
        options={props.commodities.map((c) => ({ id: c.id, label: `${c.name} (per ${c.unit})` }))}
        value={props.commodityId}
        onChange={props.onCommodity}
      />

      {props.provinces && props.onProvince && (
        <ComboField
          label="Provinsi"
          options={props.provinces.map((p) => ({ id: p, label: p }))}
          value={props.province ?? ''}
          onChange={props.onProvince}
        />
      )}

      {props.onRange && (
        <Segmented
          label="Periode"
          options={RANGE_OPTIONS.map((d) => ({ id: d, label: `${d} hari` }))}
          value={props.rangeDays as (typeof RANGE_OPTIONS)[number]}
          onChange={props.onRange}
        />
      )}
    </section>
  );
}
