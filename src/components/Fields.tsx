import { useState, type ReactNode } from 'react';
import {
  Button,
  ComboBox,
  Disclosure as AriaDisclosure,
  DisclosurePanel,
  FieldError,
  Group,
  Heading,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  NumberField,
  Popover,
  SearchField,
  Select,
  SelectValue,
  SelectionIndicator,
  Switch,
  Text,
  ToggleButton,
  ToggleButtonGroup,
  useFilter,
} from 'react-aria-components';
import { Check, ChevronDown, ChevronRight, Search, X } from 'lucide-react';

type Option = { id: string; label: string };

const ICON = { strokeWidth: 1.9, 'aria-hidden': true } as const;

function OptionList({ items }: { items: Option[] }) {
  return (
    <ListBox
      className="listbox"
      items={items}
      renderEmptyState={() => <p className="listbox-empty">Tidak ada yang cocok.</p>}
    >
      {(item) => (
        <ListBoxItem id={item.id} textValue={item.label} className="option">
          {({ isSelected }) => (
            <>
              {item.label}
              {isSelected && <Check size={18} {...ICON} />}
            </>
          )}
        </ListBoxItem>
      )}
    </ListBox>
  );
}

export function SelectField({
  label,
  options,
  value,
  onChange,
  placeholder,
}: {
  label: ReactNode;
  options: Option[];
  value: string | null;
  onChange: (id: string) => void;
  placeholder?: string;
}) {
  return (
    <Select
      className="field react-aria-Select"
      value={value}
      onChange={(key) => key != null && onChange(String(key))}
      placeholder={placeholder}
    >
      <Label>{label}</Label>
      <Button className="select-trigger">
        <SelectValue />
        <ChevronDown size={18} {...ICON} />
      </Button>
      <Popover className="popover" offset={6}>
        <OptionList items={options} />
      </Popover>
    </Select>
  );
}

/** Pilihan dengan kolom ketik untuk menyaring, dipakai untuk daftar panjang seperti 38 provinsi. */
export function ComboField({
  label,
  options,
  value,
  onChange,
}: {
  label: ReactNode;
  options: Option[];
  value: string;
  onChange: (id: string) => void;
}) {
  const labelOf = (id: string) => options.find((o) => o.id === id)?.label ?? '';
  const [input, setInput] = useState(() => labelOf(value));
  const [synced, setSynced] = useState(value);
  const { contains } = useFilter({ sensitivity: 'base' });

  // Pilihan bisa berubah dari luar (misalnya klik provinsi di tabel). Teks di kolom ikut disamakan.
  if (synced !== value) {
    setSynced(value);
    setInput(labelOf(value));
  }

  // Teks yang sama dengan pilihan sekarang berarti pengguna belum menyaring; tampilkan semua.
  const items = input === labelOf(value) ? options : options.filter((o) => contains(o.label, input));

  return (
    <ComboBox
      className="field react-aria-ComboBox"
      items={items}
      inputValue={input}
      onInputChange={setInput}
      value={value}
      // Kolom yang dikosongkan tidak menghapus pilihan: provinsi selalu harus ada. Saat kolom ditinggal,
      // teksnya kembali ke provinsi yang terpilih.
      onChange={(key) => {
        if (key != null) onChange(String(key));
        else setInput(labelOf(value));
      }}
      onOpenChange={(open) => {
        if (!open) setInput(labelOf(value));
      }}
    >
      <Label>{label}</Label>
      <Group className="combo">
        <Input className="input" />
        <Button className="combo-button" aria-label="Tampilkan semua pilihan">
          <ChevronDown size={18} {...ICON} />
        </Button>
      </Group>
      <Popover className="popover" offset={6}>
        <ListBox className="listbox" renderEmptyState={() => <p className="listbox-empty">Tidak ada yang cocok.</p>}>
          {(item: Option) => (
            <ListBoxItem id={item.id} textValue={item.label} className="option">
              {({ isSelected }) => (
                <>
                  {item.label}
                  {isSelected && <Check size={18} {...ICON} />}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const labelId = `seg-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="segmented-field">
      <span className="field-label" id={labelId}>
        {label}
      </span>
      <ToggleButtonGroup
        className="segmented"
        aria-labelledby={labelId}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[String(value)]}
        onSelectionChange={(keys) => {
          const picked = options.find((o) => keys.has(String(o.id)));
          if (picked) onChange(picked.id);
        }}
      >
        {options.map((o) => (
          <ToggleButton key={String(o.id)} id={String(o.id)} className="segment">
            <SelectionIndicator className="segment-indicator" />
            {o.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  description,
  error,
  id,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  description: string;
  /** Pesan kesalahan dari pemeriksaan saat form dikirim; null kalau isinya benar. */
  error: string | null;
  id: string;
}) {
  return (
    <NumberField
      className="field"
      id={id}
      value={value}
      onChange={onChange}
      // Batas tidak diberikan ke NumberField: kalau diberikan, angka di luar batas diam-diam dibulatkan
      // saat kolom ditinggal. Lebih jelas kalau pengguna melihat pesan kesalahannya.
      step={1}
      formatOptions={{ maximumFractionDigits: 0, useGrouping: false }}
      isInvalid={error != null}
    >
      <Label>{label}</Label>
      <Group className="num-group">
        <Input className="input" id={id} />
        <Button slot="decrement" aria-label="Kurangi">
          −
        </Button>
        <Button slot="increment" aria-label="Tambah">
          +
        </Button>
      </Group>
      {error ? <FieldError>{error}</FieldError> : <Text slot="description">{description}</Text>}
    </NumberField>
  );
}

export function SearchInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <SearchField className="field search react-aria-SearchField" value={value} onChange={onChange}>
      <Label>{label}</Label>
      <Input className="input" placeholder={placeholder} />
      <Search size={18} {...ICON} />
      <Button className="search-clear" aria-label="Kosongkan pencarian">
        <X size={18} {...ICON} />
      </Button>
    </SearchField>
  );
}

export function SwitchField({
  children,
  isSelected,
  onChange,
}: {
  children: ReactNode;
  isSelected: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Switch className="switch" isSelected={isSelected} onChange={onChange}>
      <span className="switch-track" aria-hidden="true" />
      {children}
    </Switch>
  );
}

export function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AriaDisclosure className="disclosure">
      <Heading level={3} style={{ fontSize: 'inherit' }}>
        <Button slot="trigger" className="disclosure-trigger">
          <ChevronRight size={18} {...ICON} />
          {title}
        </Button>
      </Heading>
      <DisclosurePanel className="disclosure-panel">{children}</DisclosurePanel>
    </AriaDisclosure>
  );
}
