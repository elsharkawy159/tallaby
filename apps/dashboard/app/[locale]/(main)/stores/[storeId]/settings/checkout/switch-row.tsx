import { Row, Toggle } from "@/components/seller-ui";

/** One setting with its switch at the end of the row. */
export function SwitchRow({
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description?: React.ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Row
      title={title}
      description={description}
      end={<Toggle aria-label={title} checked={checked} disabled={disabled} onCheckedChange={onChange} />}
    />
  );
}
